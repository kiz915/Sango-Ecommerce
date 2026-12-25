package com.sangofiora.backend;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sangofiora.backend.model.*;
import com.sangofiora.backend.repository.*;
import com.sangofiora.backend.service.CheckoutService;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.*;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;

/** Runs the real HTTP endpoints against a stand-in Razorpay server. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class CheckoutFlowTest {

    private static final String SECRET = "test-webhook-secret";
    private static final ObjectMapper JSON = new ObjectMapper();
    private static HttpServer gateway;
    /** Overrides for the stand-in: amount paid per Razorpay order, or a failure. */
    private static volatile boolean gatewayDown;
    private static final Map<String, Long> paidOrders = new ConcurrentHashMap<>();
    private static final Map<String, JsonNode> createdOrders = new ConcurrentHashMap<>();

    @LocalServerPort private int port;
    @Autowired private ProductRepository products;
    @Autowired private OrderRepository orders;
    @Autowired private CouponRepository coupons;
    @Autowired private CheckoutService checkout;
    private final HttpClient http = HttpClient.newHttpClient();
    private String slug;
    private int client;
    private static int nextClient;

    @DynamicPropertySource
    static void gateway(DynamicPropertyRegistry registry) throws Exception {
        gateway = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        gateway.createContext("/v1/orders", ex -> {
            byte[] in = ex.getRequestBody().readAllBytes();
            String path = ex.getRequestURI().getPath();
            int code = gatewayDown ? 500 : 200;
            String out;
            if (gatewayDown) out = "{\"error\":{\"description\":\"down\"}}";
            else if (path.endsWith("/orders")) {
                JsonNode body = JSON.readTree(in);
                String id = "order_" + body.path("receipt").asText();
                createdOrders.put(id, body);
                out = "{\"id\":\"" + id + "\"}";
            } else {
                String id = path.split("/")[3];
                Long amount = paidOrders.get(id);
                String failed = "{\"id\":\"pay_bad\",\"status\":\"failed\",\"amount\":1,\"currency\":\"INR\"}";
                out = "{\"items\":[" + failed + (amount == null ? "" : ",{\"id\":\"pay_poll\",\"status\":\"captured\",\"currency\":\"INR\",\"amount\":" + amount + "}") + "]}";
            }
            byte[] b = out.getBytes();
            ex.sendResponseHeaders(code, b.length);
            ex.getResponseBody().write(b);
            ex.close();
        });
        gateway.setExecutor(Executors.newCachedThreadPool());
        gateway.start();
        registry.add("app.razorpay.base-url", () -> "http://127.0.0.1:" + gateway.getAddress().getPort());
        registry.add("app.razorpay.key-id", () -> "rzp_test_x");
        registry.add("app.razorpay.key-secret", () -> "secret");
        registry.add("app.razorpay.webhook-secret", () -> SECRET);
        registry.add("app.frontend.url", () -> "https://shop.test/");
    }

    @AfterAll
    static void stop() { gateway.stop(0); }

    @BeforeEach
    void product() {
        gatewayDown = false;
        client = ++nextClient; // own rate-limit allowance per test
        slug = "t-" + UUID.randomUUID().toString().substring(0, 18);
        products.save(Product.builder().slug(slug).name("Test Palm").variant("").category("Palms").size("90cm").potIncluded(true)
                .price(500).mrp(500).image("/x.webp").description("").stock(3).isActive(true).isSoldOut(false).build());
    }

    @Test
    void paidWebhookPlacesTheOrderOnce() throws Exception {
        JsonNode order = json(place(2, null));
        assertEquals("Pending Payment", order.path("status").asText());
        assertEquals(1000, order.path("total").asInt());
        assertEquals(1, stock());

        JsonNode sent = createdOrders.get("order_" + order.path("orderId").asText());
        assertEquals(100000, sent.path("amount").asLong());
        assertEquals("automatic", sent.path("payment").path("capture").asText());
        assertEquals("rzp_test_x", order.path("payment").path("key").asText());
        assertEquals("order_" + order.path("orderId").asText(), order.path("payment").path("razorpayOrderId").asText());
        assertFalse(order.toString().contains("\"secret\""));

        String event = paidEvent(order, 100000);
        assertEquals(200, webhook(event, sign(event, SECRET), "evt_" + slug).statusCode());
        assertEquals(200, webhook(event, sign(event, SECRET), "evt_" + slug).statusCode());
        assertEquals(200, webhook(event, sign(event, SECRET), "evt2_" + slug).statusCode());

        Order saved = load(order);
        assertEquals("Order Placed", saved.getStatus());
        assertEquals("Paid", saved.getPaymentStatus());
        assertEquals("pay_hook", saved.getTxnId());
        assertEquals(1, stock());
    }

    @Test
    void forgedOrUnsignedWebhookIsRefused() throws Exception {
        JsonNode order = json(place(1, null));
        String event = paidEvent(order, 59900);
        assertEquals(401, webhook(event, "00", "evt_a").statusCode());
        assertEquals(401, webhook(event, null, "evt_b").statusCode());
        assertEquals(401, webhook(event + " ", sign(event, SECRET), "evt_c").statusCode());
        assertEquals("Pending Payment", load(order).getStatus());
    }

    @Test
    void paymentWindowResultNeedsAValidSignature() throws Exception {
        JsonNode order = json(place(1, null)), other = json(place(1, null));
        String rzp = "order_" + order.path("orderId").asText(), otherRzp = "order_" + other.path("orderId").asText();
        String good = sign(rzp + "|pay_poll", "secret");
        paidOrders.put(rzp, 59900L);

        assertEquals(400, verify(order, rzp, "pay_poll", "00").statusCode());
        assertEquals(400, verify(order, rzp, "pay_other", good).statusCode());
        assertEquals(400, verify(order, rzp, "pay_poll", "").statusCode());
        assertEquals(400, post("/api/orders/" + order.path("id").asText() + "/payment", "{}").statusCode());
        assertEquals(400, verify(other, rzp, "pay_poll", good).statusCode(), "a payment for one order cannot pay another");
        assertEquals("Pending Payment", load(order).getStatus());

        assertEquals("Order Placed", json(verify(order, rzp, "pay_poll", good)).path("status").asText());
        assertEquals("pay_poll", load(order).getTxnId());

        // Signed, but Razorpay has not taken the money yet
        JsonNode early = json(verify(other, otherRzp, "pay_x", sign(otherRzp + "|pay_x", "secret")));
        assertEquals("Pending Payment", early.path("status").asText());
    }

    @Test
    void wrongAmountIsNotAccepted() throws Exception {
        JsonNode order = json(place(1, null));
        String event = paidEvent(order, 100);
        webhook(event, sign(event, SECRET), "evt_" + slug);
        assertEquals("Amount mismatch", load(order).getPaymentStatus());
        assertNotEquals("Order Placed", load(order).getStatus());
    }

    @Test
    void orderPageConfirmsWhenWebhookIsLate() throws Exception {
        JsonNode order = json(place(1, null)); // 500 + 99 delivery
        assertEquals("Pending Payment", json(get("/api/orders/" + order.path("id").asText())).path("status").asText());
        paidOrders.put("order_" + order.path("orderId").asText(), 59900L);
        JsonNode seen = json(get("/api/orders/" + order.path("id").asText()));
        assertEquals("Order Placed", seen.path("status").asText());
        assertFalse(seen.toString().contains("9876543210"));
        assertFalse(seen.toString().contains("buyer@example.com"));
    }

    @Test
    void expiredOrderReturnsStockAndLatePaymentIsFlaggedForRefund() throws Exception {
        coupons.save(Coupon.builder().code(slug).percent(10).label("t").minSubtotal(0).isActive(true).usageLimit(1).timesUsed(0).firstTimeOnly(false).build());
        JsonNode order = json(place(3, slug));
        assertEquals(1350, order.path("total").asInt());
        assertEquals(0, stock());
        assertTrue(products.findBySlug(slug).orElseThrow().getIsSoldOut());

        expire(order);
        gatewayDown = true;
        checkout.releaseExpired();
        assertEquals("Pending Payment", load(order).getStatus(), "must wait while Razorpay cannot be asked");

        gatewayDown = false;
        checkout.releaseExpired();
        checkout.releaseExpired();
        assertEquals("Cancelled", load(order).getStatus());
        assertEquals(3, stock());
        assertFalse(products.findBySlug(slug).orElseThrow().getIsSoldOut());
        assertEquals(0, coupons.findByCodeIgnoreCaseAndIsActiveTrue(slug).orElseThrow().getTimesUsed());

        String event = paidEvent(order, 135000);
        webhook(event, sign(event, SECRET), "evt_" + slug);
        assertEquals("Refund due", load(order).getPaymentStatus());
        assertEquals("Cancelled", load(order).getStatus());
        assertEquals(3, stock());
    }

    @Test
    void expiryJobKeepsAnOrderThatWasPaid() throws Exception {
        JsonNode order = json(place(1, null));
        paidOrders.put("order_" + order.path("orderId").asText(), 59900L);
        expire(order);
        checkout.releaseExpired();
        assertEquals("Order Placed", load(order).getStatus());
        assertEquals(2, stock());
    }

    @Test
    void failedPaymentPageReturnsStock() throws Exception {
        gatewayDown = true;
        assertEquals(502, place(2, null).statusCode());
        assertEquals(3, stock());
    }

    @Test
    void doubleClickCreatesOneOrder() throws Exception {
        String body = body(1, null, "same-" + slug, "9876543210");
        String first = json(post("/api/checkout", body)).path("orderId").asText();
        assertEquals(first, json(post("/api/checkout", body)).path("orderId").asText());
        assertEquals(2, stock());
    }

    @Test
    void lastPlantIsSoldOnlyOnce() throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(6);
        List<Future<Integer>> results = new ArrayList<>();
        for (int i = 0; i < 6; i++) results.add(pool.submit(() -> place(2, null).statusCode()));
        int ok = 0;
        for (Future<Integer> r : results) if (r.get(30, TimeUnit.SECONDS) == 200) ok++;
        pool.shutdown();
        assertEquals(1, ok);
        assertEquals(1, stock());
    }

    @Test
    void badInputIsRefusedAndPricesCannotBeSent() throws Exception {
        assertEquals(400, post("/api/checkout", body(1, null, "a" + slug, "12345")).statusCode());
        assertEquals(400, post("/api/checkout", body(-1, null, "b" + slug, "9876543210")).statusCode());
        assertEquals(409, place(4, null).statusCode());
        assertEquals(409, place(1, "NOSUCHCODE").statusCode());
        assertEquals(3, stock());
        JsonNode quote = json(post("/api/checkout/quote", "{\"items\":[{\"slug\":\"" + slug + "\",\"qty\":1,\"price\":1}]}"));
        assertEquals(599, quote.path("total").asInt());
        assertEquals(404, get("/api/orders/" + UUID.randomUUID()).statusCode());
        assertEquals(404, get("/api/orders/SANGO-12345678").statusCode());
    }

    // ---- helpers
    private HttpResponse<String> place(int qty, String coupon) throws Exception {
        return post("/api/checkout", body(qty, coupon, UUID.randomUUID().toString(), "9876543210"));
    }

    private String body(int qty, String coupon, String key, String phone) {
        return "{\"idempotencyKey\":\"" + key + "\",\"name\":\"Asha Rao\",\"phone\":\"" + phone + "\",\"email\":\"buyer@example.com\","
                + "\"address\":\"12 Lake Road, Salem\",\"pincode\":\"636001\",\"city\":\"Salem\",\"state\":\"Tamil Nadu\",\"gstin\":\"\","
                + (coupon == null ? "" : "\"couponCode\":\"" + coupon + "\",")
                + "\"items\":[{\"slug\":\"" + slug + "\",\"qty\":" + qty + "}]}";
    }

    private String paidEvent(JsonNode order, long paise) {
        return "{\"event\":\"order.paid\",\"payload\":{\"order\":{\"entity\":{\"receipt\":\"" + order.path("orderId").asText()
                + "\"}},\"payment\":{\"entity\":{\"id\":\"pay_hook\",\"amount\":" + paise + ",\"currency\":\"INR\"}}}}";
    }

    private HttpResponse<String> verify(JsonNode order, String razorpayOrder, String payment, String signature) throws Exception {
        return post("/api/orders/" + order.path("id").asText() + "/payment", JSON.writeValueAsString(Map.of(
                "razorpay_order_id", razorpayOrder, "razorpay_payment_id", payment, "razorpay_signature", signature)));
    }

    private void expire(JsonNode order) {
        Order o = load(order);
        o.setPaymentExpiresAt(OffsetDateTime.now().minusHours(1));
        orders.save(o);
    }

    private Order load(JsonNode order) { return orders.findById(UUID.fromString(order.path("id").asText())).orElseThrow(); }
    private int stock() { return products.findBySlug(slug).orElseThrow().getStock(); }
    private JsonNode json(HttpResponse<String> r) throws Exception { assertEquals(200, r.statusCode(), r.body()); return JSON.readTree(r.body()); }

    private static String sign(String body, String secret) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(body.getBytes()));
    }

    private HttpResponse<String> webhook(String body, String signature, String eventId) throws Exception {
        HttpRequest.Builder b = request("/api/webhooks/razorpay").header("x-razorpay-event-id", eventId);
        if (signature != null) b.header("X-Razorpay-Signature", signature);
        return http.send(b.POST(HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> post(String path, String body) throws Exception {
        return http.send(request(path).POST(HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> get(String path) throws Exception {
        return http.send(request(path).GET().build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .header("Content-Type", "application/json").header("X-Real-IP", "10.1.0." + client);
    }
}
