package com.sangofiora.backend.dto;

import com.sangofiora.backend.model.Order;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/** What the order page shows. Leaves out the street address, email and full phone number. */
public record OrderView(UUID id, String orderId, String status, String paymentStatus, String paymentUrl,
                        String firstName, String city, String estimatedDelivery, OffsetDateTime createdAt,
                        int subtotal, int couponDiscount, int deliveryFee, int total, int refunded,
                        String courier, String trackingNumber, String trackingUrl, List<String> reviewed, List<Item> items) {

    public record Item(String name, String slug, String image, String size, int price, int qty) {}

    public static OrderView of(Order o, List<String> reviewed) {
        boolean payable = "Pending Payment".equals(o.getStatus());
        return new OrderView(o.getId(), o.getOrderId(), o.getStatus(), o.getPaymentStatus(),
                payable ? o.getPaymentLinkUrl() : null,
                o.getCustomerName().split(" ")[0], o.getCity(), o.getEstDeliveryDate(), o.getCreatedAt(),
                o.getSubtotal(), o.getCouponDiscount() == null ? 0 : o.getCouponDiscount(), o.getDeliveryFee(), o.getNetTotal(),
                o.getRefundedAmount() == null ? 0 : o.getRefundedAmount(), o.getCourier(), o.getTrackingNumber(), o.getTrackingUrl(), reviewed,
                o.getItems().stream().map(i -> new Item(i.getProductName(), i.getProductSlug(), i.getProductImage(),
                        i.getSize(), i.getPrice(), i.getQty())).toList());
    }
}
