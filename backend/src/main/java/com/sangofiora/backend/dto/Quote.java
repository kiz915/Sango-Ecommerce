package com.sangofiora.backend.dto;

import java.util.List;

/** Live prices for a cart. The browser only ever displays these; it never supplies them. */
public record Quote(List<Line> lines, int subtotal, String couponCode, int couponDiscount, String couponMessage,
                    int deliveryFee, int freeDeliveryAbove, int gstIncluded, int total) {

    public record Line(String slug, String name, String size, String image, int price, int qty, int available) {}
}
