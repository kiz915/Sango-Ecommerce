package com.sangofiora.backend.service;

import com.sangofiora.backend.dto.CheckoutRequest;
import com.sangofiora.backend.model.Order;
import com.sangofiora.backend.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.UUID;

/** Connects orders to Razorpay. Not transactional, so a slow gateway never holds database locks. */
@Service
@RequiredArgsConstructor
@Slf4j
public class CheckoutService {

    /** Extra time after the payment window closes, for a payment already under way. */
    private static final int GRACE_MINUTES = 5;

    private final OrderService orderService;
    private final OrderRepository orders;
    private final RazorpayClient razorpay;

    public Order checkout(CheckoutRequest request, UUID userId) {
        // A double click or a retry gets the same order back
        Optional<Order> existing = orders.findByIdempotencyKey(request.idempotencyKey());
        if (existing.isPresent()) return existing.get();

        Order order = orderService.create(request, userId);
        try {
            return orderService.attachRazorpayOrder(order.getId(), razorpay.createOrder(order));
        } catch (PaymentGatewayException e) {
            orderService.releaseUnpaid(order.getId(), "The payment window could not be opened.");
            throw e;
        }
    }

    /**
     * Called when the payment window reports success. The signature shows that the report is real; the amount is
     * then read from Razorpay itself. If Razorpay is slow, the order stays unpaid here and the order page keeps asking.
     */
    public Order verify(UUID id, String razorpayOrderId, String paymentId, String signature) {
        Order order = orders.findById(id).orElseThrow(() -> new NoSuchElementException("Order not found"));
        if (!razorpayOrderId.equals(order.getRazorpayOrderId()) || !razorpay.isValidPayment(razorpayOrderId, paymentId, signature)) {
            throw new IllegalArgumentException("This payment could not be verified.");
        }
        return refresh(id);
    }

    /** Asks Razorpay directly, so the customer sees the result even if the webhook is late. */
    public Order refresh(UUID id) {
        Order order = orders.findById(id).orElseThrow(() -> new NoSuchElementException("Order not found"));
        if (OrderService.PENDING.equals(order.getStatus()) && order.getRazorpayOrderId() != null) {
            try {
                RazorpayClient.Payment payment = razorpay.findPayment(order.getRazorpayOrderId());
                if (payment != null) return orderService.confirmPaid(order.getOrderId(), payment);
            } catch (PaymentGatewayException e) {
                log.warn("Could not check payment for {}: {}", order.getOrderId(), e.getMessage());
            }
        }
        return order;
    }

    @Scheduled(fixedDelay = 60_000, initialDelay = 60_000)
    public void releaseExpired() {
        for (UUID id : orders.findUnpaidExpiredBefore(OffsetDateTime.now().minusMinutes(GRACE_MINUTES))) {
            try {
                Order order = orders.findById(id).orElseThrow();
                if (order.getRazorpayOrderId() != null) {
                    // If Razorpay cannot be reached this throws, and the order is left for the next run
                    RazorpayClient.Payment payment = razorpay.findPayment(order.getRazorpayOrderId());
                    if (payment != null) {
                        orderService.confirmPaid(order.getOrderId(), payment);
                        continue;
                    }
                }
                orderService.releaseUnpaid(id, "Payment was not completed in time.");
            } catch (RuntimeException e) {
                log.warn("Could not release order {}: {}", id, e.getMessage());
            }
        }
    }
}
