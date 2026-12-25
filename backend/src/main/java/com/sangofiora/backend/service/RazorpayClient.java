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
import java.util.List;
import java.util.Map;

/** Talks to Razorpay Standard Checkout: the customer pays in Razorpay's window on top of our page. */
@Component
public class RazorpayClient {

    /** What was actually paid. Amount is in paise. */
    public record Payment(String id, long amount, String currency) {}

    private final AppProperties.Razorpay config;
    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    public RazorpayClient(AppProperties properties) {
        this.config = properties.getRazorpay();
    }

    /** Public: the browser needs it to open the payment window. The secret never leaves this server. */
    public String keyId() { return config.getKeyId(); }

    /** Tells Razorpay what is about to be paid, so the amount cannot be changed in the browser. */
    public String createOrder(Order order) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("amount", order.getNetTotal() * 100L);
        body.put("currency", "INR");
        body.put("receipt", order.getOrderId());
        // Take the money at once, whatever the account's own setting is
        body.put("payment", Map.of("capture", "automatic",
                "capture_options", Map.of("automatic_expiry_period", 12, "refund_speed", "normal")));
        return call("POST", "/v1/orders", body, null).path("id").asText();
    }

    /** The captured payment for this Razorpay order, or null if it has not been paid. */
    public Payment findPayment(String razorpayOrderId) {
        for (JsonNode p : call("GET", "/v1/orders/" + razorpayOrderId + "/payments", null, null).path("items")) {
            // A refunded payment was captured before
            if (List.of("captured", "refunded").contains(p.path("status").asText())) {
                return new Payment(p.path("id").asText(), p.path("amount").asLong(), p.path("currency").asText());
            }
        }
        return null;
    }

    /** Razorpay signs the result of the payment window with the key secret. */
    public boolean isValidPayment(String razorpayOrderId, String paymentId, String signature) {
        return isSigned((razorpayOrderId + "|" + paymentId).getBytes(StandardCharsets.UTF_8), config.getKeySecret(), signature);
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
        return isSigned(rawBody, config.getWebhookSecret(), signature);
    }

    private static boolean isSigned(byte[] content, String secret, String signature) {
        if (secret.isBlank() || signature == null) return false;
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] expected = HexFormat.of().formatHex(mac.doFinal(content)).getBytes(StandardCharsets.UTF_8);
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
