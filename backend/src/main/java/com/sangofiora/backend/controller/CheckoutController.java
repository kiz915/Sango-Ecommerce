package com.sangofiora.backend.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sangofiora.backend.dto.*;
import com.sangofiora.backend.security.UserPrincipal;
import com.sangofiora.backend.service.CheckoutService;
import com.sangofiora.backend.service.OrderService;
import com.sangofiora.backend.service.RazorpayClient;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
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
    private final ObjectMapper json = new ObjectMapper();

    @PostMapping("/checkout/quote")
    public Quote quote(@Valid @RequestBody QuoteRequest request) {
        return orders.quote(request);
    }

    @PostMapping("/checkout")
    public OrderView checkout(@Valid @RequestBody CheckoutRequest request, @AuthenticationPrincipal UserPrincipal user) {
        return OrderView.of(checkout.checkout(request, user == null ? null : user.getId()));
    }

    /** The id is a random UUID, not the short order number, so other people's orders cannot be guessed. */
    @GetMapping("/orders/{id}")
    public OrderView order(@PathVariable UUID id) {
        return OrderView.of(checkout.refresh(id));
    }

    @PostMapping("/webhooks/razorpay")
    public ResponseEntity<Void> razorpayWebhook(@RequestBody byte[] body,
                                                @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature,
                                                @RequestHeader(value = "x-razorpay-event-id", required = false) String eventId)
            throws IOException {
        if (!razorpay.isValidWebhook(body, signature)) return ResponseEntity.status(401).build();

        JsonNode event = json.readTree(body);
        String type = event.path("event").asText();
        if (!"payment_link.paid".equals(type)) return ResponseEntity.ok().build();

        JsonNode payment = event.at("/payload/payment/entity");
        String orderId = event.at("/payload/payment_link/entity/reference_id").asText();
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
