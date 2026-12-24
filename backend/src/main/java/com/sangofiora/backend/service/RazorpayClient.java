package com.sangofiora.backend.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sangofiora.backend.config.AppProperties;
import com.sangofiora.backend.model.Order;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Base64;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;

/** Talks to Razorpay Payment Links: the customer pays on Razorpay's own page. */
@Component
public class RazorpayClient {

    public record Link(String id, String url) {}

    /** What was actually paid. Amount is in paise. */
    public record Payment(String id, long amount, String currency) {}

    private final AppProperties.Razorpay config;
    private final String siteUrl;
    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    public RazorpayClient(AppProperties properties) {
        this.config = properties.getRazorpay();
        this.siteUrl = properties.getFrontend().getUrl().replaceAll("/+$", "");
    }

    public Link createLink(Order order) {
        Map<String, Object> customer = new LinkedHashMap<>();
        customer.put("name", order.getCustomerName());
        customer.put("contact", "+91" + order.getCustomerPhone());
        customer.put("email", order.getCustomerEmail());

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("amount", order.getNetTotal() * 100L);
        body.put("currency", "INR");
        body.put("reference_id", order.getOrderId());
        body.put("description", "Order " + order.getOrderId());
        body.put("customer", customer);
        body.put("notify", Map.of("sms", false, "email", false));
        body.put("expire_by", order.getPaymentExpiresAt().toEpochSecond());
        body.put("callback_url", siteUrl + "/order/" + order.getId());
        body.put("callback_method", "get");

        JsonNode res = call("POST", "/v1/payment_links", body, null);
        return new Link(res.path("id").asText(), res.path("short_url").asText());
    }

    /** The captured payment for this link, or null if it has not been paid. */
    public Payment findPayment(String linkId) {
        JsonNode res = call("GET", "/v1/payment_links/" + linkId, null, null);
        if (!"paid".equals(res.path("status").asText())) return null;
        String paymentId = null;
        for (JsonNode p : res.path("payments")) {
            if ("captured".equals(p.path("status").asText())) paymentId = p.path("payment_id").asText();
        }
        return new Payment(paymentId, res.path("amount_paid").asLong(), res.path("currency").asText());
    }

    /** @return the id of the refund made with this key, or null */
    public String findRefund(String paymentId, String key) {
        for (JsonNode r : call("GET", "/v1/payments/" + paymentId + "/refunds?count=100", null, null).path("items")) {
            if (key.equals(r.path("receipt").asText()) && !"failed".equals(r.path("status").asText())) return r.path("id").asText();
        }
        return null;
    }

    /** Repeating a refund with the same key returns the first one instead of paying out twice. */
    public String refund(String paymentId, long amountPaise, String key) {
        return call("POST", "/v1/payments/" + paymentId + "/refund", Map.of("amount", amountPaise, "receipt", key), key).path("id").asText();
    }

    /** Must be given the exact bytes received: re-writing the JSON would change the signature. */
    public boolean isValidWebhook(byte[] rawBody, String signature) {
        if (config.getWebhookSecret().isBlank() || signature == null) return false;
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(config.getWebhookSecret().getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] expected = HexFormat.of().formatHex(mac.doFinal(rawBody)).getBytes(StandardCharsets.UTF_8);
            return MessageDigest.isEqual(expected, signature.getBytes(StandardCharsets.UTF_8));
        } catch (java.security.GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    private JsonNode call(String method, String path, Object body, String refundKey) {
        if (config.getKeyId().isBlank() || config.getKeySecret().isBlank()) {
            throw new PaymentGatewayException("Razorpay keys are not configured", null, true);
        }
        String auth = Base64.getEncoder().encodeToString(
                (config.getKeyId() + ":" + config.getKeySecret()).getBytes(StandardCharsets.UTF_8));
        try {
            HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(config.getBaseUrl() + path))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Basic " + auth)
                    .header("Content-Type", "application/json")
                    .method(method, body == null
                            ? HttpRequest.BodyPublishers.noBody()
                            : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
            if (refundKey != null) request.header("X-Refund-Idempotency", refundKey);
            HttpResponse<String> response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
            JsonNode result = json.readTree(response.body());
            if (response.statusCode() / 100 != 2) {
                throw new PaymentGatewayException("Razorpay " + response.statusCode() + ": "
                        + result.path("error").path("description").asText(), null, response.statusCode() / 100 == 4 && response.statusCode() != 409 && response.statusCode() != 429);
            }
            return result;
        } catch (java.io.IOException e) {
            throw new PaymentGatewayException("Razorpay could not be reached", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new PaymentGatewayException("Interrupted while calling Razorpay", e);
        }
    }
}
