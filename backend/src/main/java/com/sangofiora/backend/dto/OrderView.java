package com.sangofiora.backend.dto;

import com.sangofiora.backend.model.Order;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/** What the order page shows. Leaves out the street address, email and full phone number. */
public record OrderView(UUID id, String orderId, String status, String paymentStatus, Payment payment,
                        String firstName, String city, String estimatedDelivery, OffsetDateTime createdAt,
                        int subtotal, int couponDiscount, int deliveryFee, int total, int refunded,
                        String courier, String trackingNumber, String trackingUrl, List<String> reviewed, List<Item> items) {

    public record Item(String name, String slug, String image, String size, int price, int qty) {}

    /** What the browser needs to open the payment window. Amount is in paise. */
    public record Payment(String key, String razorpayOrderId, long amount, long secondsLeft) {}

    public static OrderView of(Order o, List<String> reviewed, String razorpayKey) {
        long left = o.getPaymentExpiresAt() == null ? 0 : Duration.between(OffsetDateTime.now(), o.getPaymentExpiresAt()).toSeconds();
        boolean payable = "Pending Payment".equals(o.getStatus()) && o.getRazorpayOrderId() != null && left > 0;
        return new OrderView(o.getId(), o.getOrderId(), o.getStatus(), o.getPaymentStatus(),
                payable ? new Payment(razorpayKey, o.getRazorpayOrderId(), o.getNetTotal() * 100L, left) : null,
                o.getCustomerName().split(" ")[0], o.getCity(), o.getEstDeliveryDate(), o.getCreatedAt(),
                o.getSubtotal(), o.getCouponDiscount() == null ? 0 : o.getCouponDiscount(), o.getDeliveryFee(), o.getNetTotal(),
                o.getRefundedAmount() == null ? 0 : o.getRefundedAmount(), o.getCourier(), o.getTrackingNumber(), o.getTrackingUrl(), reviewed,
                o.getItems().stream().map(i -> new Item(i.getProductName(), i.getProductSlug(), i.getProductImage(),
                        i.getSize(), i.getPrice(), i.getQty())).toList());
    }
}
