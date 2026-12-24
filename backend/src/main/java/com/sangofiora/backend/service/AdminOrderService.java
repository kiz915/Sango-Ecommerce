package com.sangofiora.backend.service;

import com.sangofiora.backend.model.Order;
import com.sangofiora.backend.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminOrderService {

    private static final String REFUNDING = "Refunding";
    private static final List<String> REFUNDABLE = List.of("Paid", "Partly refunded", "Refund due", REFUNDING);

    public record Change(String status, String courier, String trackingNumber, String trackingUrl, String estDeliveryDate) {}

    private final OrderRepository orders;
    private final OrderService orderService;
    private final RazorpayClient razorpay;
    private final EmailService emails;
    private final Audit audit;
    private final TransactionTemplate tx;

    public Order update(UUID id, Change c) {
        return tx.execute(t -> {
            Order o = orders.findByIdWithLock(id).orElseThrow();
            if (OrderService.PENDING.equals(o.getStatus())) throw new IllegalStateException("This order is not paid yet.");
            if (OrderService.CANCELLED.equals(o.getStatus())) throw new IllegalStateException("This order is cancelled.");
            o.setCourier(clean(c.courier()));
            o.setTrackingNumber(clean(c.trackingNumber()));
            o.setTrackingUrl(clean(c.trackingUrl()));
            if (clean(c.estDeliveryDate()) != null) o.setEstDeliveryDate(clean(c.estDeliveryDate()));
            if (c.status() != null && !c.status().equals(o.getStatus())) {
                int step = OrderService.STEPS.indexOf(c.status());
                if (step < 0) throw new IllegalArgumentException("Unknown order state.");
                audit.record("Order " + o.getOrderId(), o.getStatus() + " to " + c.status());
                o.setStatus(c.status());
                o.setStatusStep(step + 1);
                o.setTrackingNotes(null);
                if (OrderService.SHIPPED.equals(c.status())) emails.shipped(o);
                if (OrderService.DELIVERED.equals(c.status())) {
                    o.setDeliveredAt(OffsetDateTime.now());
                    emails.delivered(o);
                }
            }
            return o;
        });
    }

    /**
     * Sends money back through Razorpay. The order is marked first, so two clicks cannot refund twice, and the
     * network call is made outside the database transaction.
     */
    public Order refund(UUID id, int amount, int alreadyRefunded, boolean cancel, boolean restock) {
        record Start(String payment, String key) {}
        Start start = tx.execute(t -> {
            Order o = orders.findByIdWithLock(id).orElseThrow();
            int done = o.getRefundedAmount() == null ? 0 : o.getRefundedAmount();
            if (o.getPaidAt() == null || o.getTxnId() == null || !o.getTxnId().startsWith("pay_") || !REFUNDABLE.contains(o.getPaymentStatus())) {
                throw new IllegalStateException("This order has no payment that can be refunded here. Check it in Razorpay.");
            }
            if (done != alreadyRefunded) throw new IllegalStateException("This order changed while you had it open. Reload and check it first.");
            if (amount < 1 || amount > o.getNetTotal() - done) {
                throw new IllegalArgumentException("Refund between \u20b91 and \u20b9" + (o.getNetTotal() - done) + ".");
            }
            String pending = "pending:" + amount;
            if (REFUNDING.equals(o.getPaymentStatus()) && !pending.equals(o.getRefundId())) {
                throw new IllegalStateException("A refund of \u20b9" + o.getRefundId().substring(8) + " is not confirmed yet. Repeat that amount to finish it.");
            }
            o.setPaymentStatus(REFUNDING);
            o.setRefundId(pending);
            return new Start(o.getTxnId(), o.getOrderId() + "-" + done + "-" + amount);
        });

        String refundId = send(id, start.payment(), start.key(), amount);
        return tx.execute(t -> {
            Order o = orders.findByIdWithLock(id).orElseThrow();
            if (!REFUNDING.equals(o.getPaymentStatus())) return o; // another click finished it
            int total = (o.getRefundedAmount() == null ? 0 : o.getRefundedAmount()) + amount;
            o.setRefundedAmount(total);
            o.setRefundId(refundId);
            o.setPaymentStatus(total >= o.getNetTotal() ? "Refunded" : "Partly refunded");
            if (cancel && !OrderService.CANCELLED.equals(o.getStatus())) {
                if (restock) orderService.restock(o);
                o.setStatus(OrderService.CANCELLED);
                o.setStatusStep(0);
                o.setTrackingNotes("Cancelled and refunded.");
            }
            emails.refunded(o, amount);
            audit.record("Refunded order " + o.getOrderId(), "\u20b9" + amount + (cancel ? ", cancelled" : "") + (restock ? ", stock returned" : ""));
            return o;
        });
    }

    private String send(UUID id, String payment, String key, int amount) {
        try {
            return razorpay.refund(payment, amount * 100L, key);
        } catch (PaymentGatewayException e) {
            return afterFailure(id, payment, key, e);
        }
    }

    /** A refusal can also mean that an earlier try, whose answer was lost, already went through. */
    private String afterFailure(UUID id, String payment, String key, PaymentGatewayException error) {
        String existing;
        try {
            existing = razorpay.findRefund(payment, key);
        } catch (PaymentGatewayException e) {
            throw unconfirmed();
        }
        if (existing != null) return existing;
        if (!error.isRefused()) throw unconfirmed();
        tx.executeWithoutResult(t -> {
            Order o = orders.findByIdWithLock(id).orElseThrow();
            if (!REFUNDING.equals(o.getPaymentStatus())) return;
            boolean partly = o.getRefundedAmount() != null && o.getRefundedAmount() > 0;
            o.setPaymentStatus(partly ? "Partly refunded" : OrderService.CANCELLED.equals(o.getStatus()) ? "Refund due" : "Paid");
            o.setRefundId(null);
        });
        throw new IllegalStateException("Razorpay did not accept the refund: " + error.getMessage());
    }

    private static IllegalStateException unconfirmed() {
        return new IllegalStateException("Razorpay did not answer, so the refund is not confirmed. Press refund again with the same amount: it cannot be paid twice.");
    }

    private static String clean(String s) { return s == null || s.isBlank() ? null : s.trim(); }
}
