package com.sangofiora.backend.controller;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sangofiora.backend.dto.*;
import com.sangofiora.backend.security.UserPrincipal;
import com.sangofiora.backend.service.CheckoutService;
import com.sangofiora.backend.service.OrderService;
import com.sangofiora.backend.service.RazorpayClient;
import com.sangofiora.backend.service.ReviewService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.UUID;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@Slf4j
public class CheckoutController {

    private final CheckoutService checkout;
    private final OrderService orders;
    private final RazorpayClient razorpay;
    private final ReviewService reviews;

    public record Find(@NotBlank(message = "Enter your order number") @Size(max = 30) String orderId,
                       @NotNull @Pattern(regexp = "[6-9][0-9]{9}", message = "Enter the 10-digit mobile number") String phone) {}

    public record NewReview(@NotBlank String slug, @NotNull(message = "Choose 1 to 5 stars") @Min(1) @Max(5) Integer rating,
                            @Size(max = 2000, message = "Keep it under 2000 letters") String body) {}

    /** Exactly what Razorpay's window hands to the browser. */
    public record Paid(@JsonProperty("razorpay_order_id") @NotBlank String razorpayOrderId,
                       @JsonProperty("razorpay_payment_id") @NotBlank String paymentId,
                       @JsonProperty("razorpay_signature") @NotBlank String signature) {}

    private final ObjectMapper json = new ObjectMapper();

    @PostMapping("/checkout/quote")
    public Quote quote(@Valid @RequestBody QuoteRequest request) {
        return orders.quote(request);
    }

    @PostMapping("/checkout")
    public OrderView checkout(@Valid @RequestBody CheckoutRequest request, @AuthenticationPrincipal UserPrincipal user) {
        return OrderView.of(checkout.checkout(request, user == null ? null : user.getId()), List.of(), razorpay.keyId());
    }

    /** The id is a random UUID, not the short order number, so other people's orders cannot be guessed. */
    @GetMapping("/orders/{id}")
    public OrderView order(@PathVariable UUID id) {
        return OrderView.of(checkout.refresh(id), reviews.reviewedSlugs(id), razorpay.keyId());
    }

    @PostMapping("/orders/{id}/payment")
    public OrderView verifyPayment(@PathVariable UUID id, @Valid @RequestBody Paid p) {
        return OrderView.of(checkout.verify(id, p.razorpayOrderId(), p.paymentId(), p.signature()), reviews.reviewedSlugs(id), razorpay.keyId());
    }

    /** For customers who lost their link. Both the order number and the phone must match. */
    @PostMapping("/orders/find")
    public Map<String, UUID> find(@Valid @RequestBody Find f) {
        return Map.of("id", orders.find(f.orderId(), f.phone()));
    }

    @PostMapping("/orders/{id}/reviews")
    public void review(@PathVariable UUID id, @Valid @RequestBody NewReview r) {
        reviews.add(id, r.slug(), r.rating(), r.body());
    }

    @PostMapping("/webhooks/razorpay")
    public ResponseEntity<Void> razorpayWebhook(@RequestBody byte[] body,
                                                @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature,
                                                @RequestHeader(value = "x-razorpay-event-id", required = false) String eventId)
            throws IOException {
        if (!razorpay.isValidWebhook(body, signature)) return ResponseEntity.status(401).build();

        JsonNode event = json.readTree(body);
        String type = event.path("event").asText();
        if (!"order.paid".equals(type)) return ResponseEntity.ok().build();

        JsonNode payment = event.at("/payload/payment/entity");
        String orderId = event.at("/payload/order/entity/receipt").asText();
        String paymentId = payment.path("id").asText();
        try {
            orders.handlePaidEvent(eventId == null ? type + ":" + paymentId : eventId, type, orderId,
                    new RazorpayClient.Payment(paymentId, payment.path("amount").asLong(), payment.path("currency").asText()));
        } catch (NoSuchElementException e) {
            log.warn("Payment {} is for an unknown order {}", paymentId, orderId);
        }
        return ResponseEntity.ok().build();
    }
}
