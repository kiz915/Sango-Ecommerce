package com.sangofiora.backend;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sangofiora.backend.model.*;
import com.sangofiora.backend.repository.*;
import com.sangofiora.backend.service.EmailService;
import com.sangofiora.backend.service.OrderService;
import com.sangofiora.backend.service.RazorpayClient;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.*;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;

/** Admin features over real HTTP, with stand-ins for Razorpay refunds and the email service. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class AdminFlowTest {

    private static final String SECRET = "0123456789abcdef0123456789abcdef";
    private static final ObjectMapper JSON = new ObjectMapper();
    private static HttpServer server;
    private static volatile String mode;
    /** Refunds the stand-in made: key to amount. */
    private static final Map<String, Long> refunds = new ConcurrentHashMap<>();
    private static final List<JsonNode> sent = new CopyOnWriteArrayList<>();
    private static volatile boolean mailDown;

    @LocalServerPort private int port;
    @Autowired private ProductRepository products;
    @Autowired private OrderRepository orders;
    @Autowired private OrderService orderService;
    @Autowired private EmailService emails;
    @Autowired private EmailMessageRepository messages;
    private final HttpClient http = HttpClient.newHttpClient();
    private String admin;

    @DynamicPropertySource
    static void setup(DynamicPropertyRegistry registry) throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/payments", ex -> {
            byte[] in = ex.getRequestBody().readAllBytes();
            int code = 200;
            String out;
            if (ex.getRequestMethod().equals("GET")) {
                List<Map<String, String>> items = new ArrayList<>();
                refunds.keySet().forEach(k -> items.add(Map.of("id", "rfnd_" + k, "receipt", k)));
                out = JSON.writeValueAsString(Map.of("items", items));
            } else {
                String key = ex.getRequestHeaders().getFirst("X-Refund-Idempotency");
                if (mode.equals("refuse")) {
                    code = 400;
                    out = "{\"error\":{\"description\":\"Not enough balance\"}}";
                } else {
                    refunds.putIfAbsent(key, JSON.readTree(in).path("amount").asLong());
                    out = "{\"id\":\"rfnd_" + key + "\"}";
                    // The refund is made but the answer is lost
                    if (mode.equals("lost")) code = 500;
                }
            }
            if (mode.equals("down")) code = 503;
            ex.sendResponseHeaders(code, out.getBytes().length);
            ex.getResponseBody().write(out.getBytes());
            ex.close();
        });
        server.createContext("/emails", ex -> {
            sent.add(JSON.readTree(ex.getRequestBody().readAllBytes()));
            ex.sendResponseHeaders(mailDown ? 500 : 200, -1);
            ex.close();
        });
        server.setExecutor(Executors.newCachedThreadPool());
        server.start();
        String base = "http://127.0.0.1:" + server.getAddress().getPort();
        registry.add("app.razorpay.base-url", () -> base);
        registry.add("app.razorpay.key-id", () -> "x");
        registry.add("app.razorpay.key-secret", () -> "x");
        registry.add("app.mail.base-url", () -> base);
        registry.add("app.mail.api-key", () -> "x");
        registry.add("app.mail.from", () -> "Shop <shop@shop.test>");
        registry.add("app.frontend.url", () -> "https://shop.test");
        registry.add("app.jwt.secret", () -> SECRET);
        registry.add("app.jwt.issuer", () -> "https://auth.test");
        registry.add("app.admin-emails", () -> "owner@shop.test");
        registry.add("app.upload.dir", () -> "target/test-uploads");
    }

    @AfterAll
    static void stop() { server.stop(0); }

    @BeforeEach
    void reset() throws Exception {
        mode = "ok";
        mailDown = false;
        admin = token("owner@shop.test", "aal2", "google");
    }

    @Test
    void onlyTheOwnerWithBothStepsGetsIn() throws Exception {
        assertEquals(200, call("GET", "/api/admin/me", null, admin).statusCode());
        assertEquals(403, call("GET", "/api/admin/me", null, token("owner@shop.test", "aal1", "google")).statusCode());
        assertEquals(403, call("GET", "/api/admin/me", null, token("owner@shop.test", "aal2", "email")).statusCode());
        assertEquals(403, call("GET", "/api/admin/me", null, token("other@shop.test", "aal2", "google")).statusCode());
        assertEquals(401, call("GET", "/api/admin/me", null, admin.substring(0, admin.length() - 4) + "AAAA").statusCode());
        assertEquals(401, call("GET", "/api/admin/me", null, null).statusCode());
    }

    @Test
    void onlyTheOwnerCanDownloadABackup() throws Exception {
        assertEquals(401, call("POST", "/api/admin/backup", null, null).statusCode());
        assertEquals(403, call("POST", "/api/admin/backup", null, token("other@shop.test", "aal2", "google")).statusCode());
        HttpResponse<String> copy = call("POST", "/api/admin/backup", null, admin);
        assertEquals(200, copy.statusCode());
        assertTrue(copy.body().contains("insert into public.products"));
        assertTrue(ok(call("GET", "/api/admin/activity", null, admin)).toString().contains("Downloaded a backup"));
        assertFalse(ok(call("GET", "/api/admin/backup", null, admin)).path("daily").asBoolean());
    }

    @Test
    void addsAndEditsAProduct() throws Exception {
        JsonNode p = ok(call("POST", "/api/admin/products", product("New Palm", 500, 10, null, true), admin));
        String id = p.path("id").asText(), slug = p.path("slug").asText();
        assertEquals("new-palm-90cm", slug);
        assertEquals("new-palm-90cm-2", ok(call("POST", "/api/admin/products", product("New Palm", 500, 10, null, true), admin)).path("slug").asText());
        assertEquals(2, ok(call("GET", "/api/products/" + slug, null, null)).path("images").size());

        // Three are sold while the owner has the form open and raises 10 to 15
        Product live = products.findBySlug(slug).orElseThrow();
        live.setStock(7);
        products.save(live);
        JsonNode saved = ok(call("PUT", "/api/admin/products/" + id, product("New Palm", 450, 15, 10, true), admin));
        assertEquals(12, saved.path("stock").asInt());
        assertEquals(450, saved.path("price").asInt());
        assertEquals(slug, saved.path("slug").asText());
        assertEquals(2, saved.path("images").size());
        assertEquals("/uploads/plants/a.webp", products.findBySlug(slug).orElseThrow().getImage());

        call("PUT", "/api/admin/products/" + id, product("New Palm", 450, 12, 12, false), admin);
        assertEquals(404, call("GET", "/api/products/" + slug, null, null).statusCode());
        assertEquals(400, call("PUT", "/api/admin/products/" + id, product("", 0, -1, 12, true), admin).statusCode());
        assertEquals(400, call("POST", "/api/admin/products", "nonsense", admin).statusCode());
        assertEquals(400, call("POST", "/api/admin/products", product("Bad Height", 500, 1, null, true).replace("90cm", "tall"), admin).statusCode());

        ok(call("POST", "/api/admin/products/bulk", "{\"ids\":[\"" + id + "\"],\"active\":true,\"pricePercent\":10}", admin));
        assertEquals(495, ok(call("GET", "/api/products/" + slug, null, null)).path("price").asInt());
        assertTrue(ok(call("GET", "/api/admin/activity", null, admin)).toString().contains("owner@shop.test"));
    }

    @Test
    void acceptsOnlyRealPhotosAndVideos() throws Exception {
        byte[] png = {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10, 0, 0, 0, 0, 0};
        JsonNode stored = ok(upload(png, "../../evil.html", admin));
        assertEquals("IMAGE", stored.path("kind").asText());
        assertTrue(stored.path("url").asText().matches("/uploads/plants/[0-9a-f-]{36}\\.png"));
        HttpResponse<byte[]> back = http.send(request(stored.path("url").asText()).GET().build(), HttpResponse.BodyHandlers.ofByteArray());
        assertArrayEquals(png, back.body());

        assertEquals("VIDEO", ok(upload("\0\0\0\u0018ftypmp42....".getBytes(), "v.mp4", admin)).path("kind").asText());
        assertEquals(400, upload("<svg onload=alert(1)></svg>".getBytes(), "x.png", admin).statusCode());
        assertEquals(400, upload("<html><script>1</script>".getBytes(), "x.jpg", admin).statusCode());
        assertEquals(401, upload(png, "a.png", null).statusCode());
        try (var files = Files.list(Path.of("target/test-uploads"))) {
            assertTrue(files.allMatch(f -> f.toString().matches(".*\\.(png|mp4)")));
        }
    }

    @Test
    void ordersMoveForwardAndCustomersAreTold() throws Exception {
        Order o = paidOrder(2);
        assertEquals(1, ok(call("GET", "/api/admin/orders?q=" + o.getOrderId().toLowerCase(), null, admin)).path("total").asInt());
        String url = "/api/admin/orders/" + o.getId();
        assertEquals(400, call("PUT", url, "{\"status\":\"Shipped\",\"trackingUrl\":\"javascript:alert(1)\"}", admin).statusCode());
        ok(call("PUT", url, "{\"status\":\"Shipped\",\"courier\":\"DTDC\",\"trackingNumber\":\"D1\",\"trackingUrl\":\"https://t.test/D1\"}", admin));
        JsonNode seen = ok(call("GET", "/api/orders/" + o.getId(), null, null));
        assertEquals("Shipped", seen.path("status").asText());
        assertEquals("D1", seen.path("trackingNumber").asText());

        mailDown = true;
        emails.sendWaiting();
        EmailMessage waiting = messages.findAll().stream().filter(m -> m.getDedupeKey().equals("shipped:" + o.getOrderId())).findFirst().orElseThrow();
        assertNull(waiting.getSentAt());
        assertTrue(waiting.getNextAttemptAt().isAfter(java.time.OffsetDateTime.now()));
        mailDown = false;
        messages.findAll().forEach(m -> { m.setNextAttemptAt(java.time.OffsetDateTime.now().minusMinutes(1)); messages.save(m); });
        sent.clear();
        emails.sendWaiting();
        emails.sendWaiting();
        List<JsonNode> mine = sent.stream().filter(m -> m.toString().contains(o.getOrderId())).toList();
        assertEquals(1, mine.stream().filter(m -> m.path("subject").asText().endsWith("is confirmed")).count());
        assertEquals(1, mine.stream().filter(m -> m.path("subject").asText().startsWith("New order")).count());
        assertEquals(1, mine.stream().filter(m -> m.path("subject").asText().endsWith("on its way")).count());
        assertTrue(mine.stream().noneMatch(m -> m.path("html").asText().contains("<b>Buyer")), "names are escaped");
    }

    @Test
    void refundsNeverPayTwice() throws Exception {
        Order o = paidOrder(2); // 2 x 600, free delivery
        String slug = o.getItems().getFirst().getProductSlug(), url = "/api/admin/orders/" + o.getId() + "/refund";
        assertEquals(400, call("POST", url, refund(1201, 0, false), admin).statusCode());

        mode = "refuse";
        HttpResponse<String> refused = call("POST", url, refund(200, 0, false), admin);
        assertEquals(409, refused.statusCode());
        assertTrue(refused.body().contains("Not enough balance"));
        assertEquals("Paid", load(o).getPaymentStatus());

        mode = "down";
        assertEquals(409, call("POST", url, refund(200, 0, false), admin).statusCode());
        assertEquals("Refunding", load(o).getPaymentStatus());
        assertEquals(409, call("POST", url, refund(300, 0, false), admin).statusCode(), "another amount must wait");

        mode = "ok";
        ExecutorService pool = Executors.newFixedThreadPool(4);
        List<Future<HttpResponse<String>>> clicks = new ArrayList<>();
        for (int i = 0; i < 4; i++) clicks.add(pool.submit(() -> call("POST", url, refund(200, 0, false), admin)));
        for (var c : clicks) assertTrue(List.of(200, 409).contains(c.get().statusCode()));
        pool.shutdown();
        assertEquals(200, load(o).getRefundedAmount());
        assertEquals("Partly refunded", load(o).getPaymentStatus());

        mode = "lost"; // the refund is made, the answer is lost, and the list of refunds shows it
        ok(call("POST", url, refund(1000, 200, true), admin));
        Order done = load(o);
        assertEquals("Refunded", done.getPaymentStatus());
        assertEquals("Cancelled", done.getStatus());
        assertEquals(1200, done.getRefundedAmount());
        assertEquals(5, products.findBySlug(slug).orElseThrow().getStock());
        assertEquals(120000, refunds.entrySet().stream().filter(e -> e.getKey().startsWith(o.getOrderId())).mapToLong(Map.Entry::getValue).sum());
        assertEquals(409, call("POST", url, refund(1, 1200, true), admin).statusCode());
    }

    @Test
    void onlyBuyersReviewAndOnlyAfterDelivery() throws Exception {
        Order o = paidOrder(1);
        String slug = o.getItems().getFirst().getProductSlug(), url = "/api/orders/" + o.getId() + "/reviews";
        String body = "{\"slug\":\"" + slug + "\",\"rating\":4,\"body\":\"Looks real\"}";
        assertEquals(409, call("POST", url, body, null).statusCode());
        ok(call("PUT", "/api/admin/orders/" + o.getId(), "{\"status\":\"Delivered\"}", admin));
        assertEquals(404, call("POST", url, body.replace(slug, "other"), null).statusCode());
        assertEquals(400, call("POST", url, body.replace("4", "6"), null).statusCode());
        ok(call("POST", url, body, null));
        assertEquals(409, call("POST", url, body, null).statusCode());
        assertEquals(0, ok(call("GET", "/api/products/" + slug + "/reviews", null, null)).size(), "hidden until approved");

        JsonNode mine = null;
        for (JsonNode r : ok(call("GET", "/api/admin/reviews", null, admin))) if (slug.equals(r.path("slug").asText())) mine = r;
        ok(call("PUT", "/api/admin/reviews/" + mine.path("id").asText(), "{\"status\":\"PUBLISHED\",\"reply\":\"Thank you\"}", admin));
        JsonNode shown = ok(call("GET", "/api/products/" + slug + "/reviews", null, null));
        assertEquals("Thank you", shown.get(0).path("reply").asText());
        JsonNode p = ok(call("GET", "/api/products/" + slug, null, null));
        assertEquals(4.0, p.path("rating").asDouble());
        assertEquals(1, p.path("reviewCount").asInt());
        assertTrue(ok(call("GET", "/api/orders/" + o.getId(), null, null)).path("reviewed").toString().contains(slug));
    }

    @Test
    void findsAnOrderOnlyWithTheRightPhone() throws Exception {
        Order o = paidOrder(1);
        assertEquals(o.getId().toString(), ok(call("POST", "/api/orders/find",
                "{\"orderId\":\"" + o.getOrderId().toLowerCase() + "\",\"phone\":\"9876543210\"}", null)).path("id").asText());
        assertEquals(409, call("POST", "/api/orders/find", "{\"orderId\":\"" + o.getOrderId() + "\",\"phone\":\"9876543211\"}", null).statusCode());
    }

    @Test
    void savesCouponsPagesSettingsAndMessages() throws Exception {
        String coupon = "{\"code\":\"pongal\",\"percent\":12,\"minSubtotal\":100,\"firstTimeOnly\":false,\"active\":true}";
        assertEquals("PONGAL", ok(call("POST", "/api/admin/coupons", coupon, admin)).path("code").asText());
        assertEquals(409, call("POST", "/api/admin/coupons", coupon, admin).statusCode());
        assertEquals(400, call("POST", "/api/admin/coupons", coupon.replace("12", "95"), admin).statusCode());
        ok(call("PUT", "/api/admin/coupons/PONGAL", coupon.replace("true", "false"), admin));
        assertTrue(ok(call("GET", "/api/admin/coupons", null, admin)).toString().contains("PONGAL"));

        ok(call("PUT", "/api/admin/pages/about", "{\"title\":\"About us\",\"body\":\"Hello\"}", admin));
        assertEquals("Hello", ok(call("GET", "/api/pages/about", null, null)).path("body").asText());
        assertEquals(404, call("PUT", "/api/admin/pages/none", "{\"title\":\"x\",\"body\":\"y\"}", admin).statusCode());

        com.fasterxml.jackson.databind.node.ObjectNode s = (com.fasterxml.jackson.databind.node.ObjectNode) ok(call("GET", "/api/admin/settings", null, admin));
        s.put("address", "New street").put("instagram", "");
        ok(call("PUT", "/api/admin/settings", s.toString(), admin));
        assertEquals("New street", ok(call("GET", "/api/shop", null, null)).path("address").asText());
        assertEquals(400, call("PUT", "/api/admin/settings", s.put("paymentWindowMinutes", 5).toString(), admin).statusCode());

        ok(call("POST", "/api/contact", "{\"name\":\"Asha\",\"email\":\"a@b.test\",\"message\":\"Hi\"}", null));
        JsonNode m = ok(call("GET", "/api/admin/enquiries", null, admin)).get(0);
        ok(call("PUT", "/api/admin/enquiries/" + m.path("id").asText() + "?resolved=true", "", admin));
        JsonNode d = ok(call("GET", "/api/admin/dashboard", null, admin));
        assertEquals(30, d.path("days").size());
        assertEquals(0, d.path("newMessages").asInt());
    }

    // helpers

    private Order paidOrder(int qty) {
        String slug = "a-" + UUID.randomUUID();
        Product p = products.save(Product.builder().slug(slug).name("Test Palm").variant("").category("Palms").size("90cm").potIncluded(true)
                .price(600).mrp(600).discount(0).image("/x.webp").description("").stock(5 - qty).isActive(true).isSoldOut(false).build());
        int delivery = qty * 600 >= 999 ? 0 : 99;
        Order o = Order.builder().orderId("SANGO-" + ThreadLocalRandom.current().nextInt(10_000_000, 99_999_999)).customerName("<b>Buyer One")
                .customerPhone("9876543210").customerEmail("buyer@example.com").shippingAddress("1 Street").pincode("636001").city("Salem")
                .state("Tamil Nadu").paymentMethod("ONLINE").paymentStatus("Pending").status("Pending Payment").statusStep(0)
                .subtotal(qty * 600).deliveryFee(delivery).netTotal(qty * 600 + delivery).build();
        o.getItems().add(OrderItem.builder().order(o).productId(p.getId()).productName("Test Palm").productSlug(slug).size("90cm").price(600).qty(qty).build());
        orders.save(o);
        return orderService.confirmPaid(o.getOrderId(), new RazorpayClient.Payment("pay_" + o.getOrderId(), o.getNetTotal() * 100L, "INR"));
    }

    private Order load(Order o) { return orders.findById(o.getId()).orElseThrow(); }

    private static String refund(int amount, int already, boolean cancel) {
        return "{\"amount\":" + amount + ",\"alreadyRefunded\":" + already + ",\"cancel\":" + cancel + ",\"restock\":" + cancel + "}";
    }

    private static String product(String name, int price, int stock, Integer before, boolean active) {
        return "{\"name\":\"" + name + "\",\"category\":\"Palms\",\"size\":\"90cm\",\"potIncluded\":true,\"price\":" + price
                + ",\"stock\":" + stock + ",\"stockBefore\":" + before + ",\"active\":" + active
                + ",\"images\":[{\"url\":\"/uploads/plants/v.mp4\",\"kind\":\"VIDEO\",\"cutout\":false},{\"url\":\"/uploads/plants/a.webp\",\"kind\":\"IMAGE\",\"cutout\":true}]}";
    }

    private static String token(String email, String aal, String provider) throws Exception {
        SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), new JWTClaimsSet.Builder()
                .subject(UUID.randomUUID().toString()).issuer("https://auth.test").audience("authenticated")
                .expirationTime(new Date(System.currentTimeMillis() + 600_000)).claim("email", email).claim("aal", aal)
                .claim("app_metadata", Map.of("providers", List.of(provider))).claim("user_metadata", Map.of("role", "admin")).build());
        jwt.sign(new MACSigner(SECRET));
        return jwt.serialize();
    }

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).header("X-Real-IP", "10.1.0." + ThreadLocalRandom.current().nextInt(250));
    }

    private HttpResponse<String> call(String method, String path, String body, String token) throws Exception {
        HttpRequest.Builder r = request(path).header("Content-Type", "application/json").header("Origin", "https://shop.test")
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        if (token != null) r.header("Authorization", "Bearer " + token);
        return http.send(r.build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> upload(byte[] file, String name, String token) throws Exception {
        java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream();
        b.write(("--x\r\nContent-Disposition: form-data; name=\"file\"; filename=\"" + name + "\"\r\nContent-Type: image/png\r\n\r\n").getBytes());
        b.write(file);
        b.write("\r\n--x--\r\n".getBytes());
        HttpRequest.Builder r = request("/api/admin/media").header("Content-Type", "multipart/form-data; boundary=x")
                .POST(HttpRequest.BodyPublishers.ofByteArray(b.toByteArray()));
        if (token != null) r.header("Authorization", "Bearer " + token);
        return http.send(r.build(), HttpResponse.BodyHandlers.ofString());
    }

    private static JsonNode ok(HttpResponse<String> r) throws Exception {
        assertEquals(2, r.statusCode() / 100, r.statusCode() + " " + r.body());
        return r.body().isEmpty() ? JSON.createObjectNode() : JSON.readTree(r.body());
    }
}
