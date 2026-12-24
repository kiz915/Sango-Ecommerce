package com.sangofiora.backend.dto;

import com.sangofiora.backend.model.ShopSettings;

/** Shop details and delivery rules, as shown to customers. */
public record ShopView(String name, String phone, String whatsapp, String email, String address, String instagram,
                       int deliveryFee, int freeDeliveryAbove, int deliveryDays, int gstPercent) {

    public static ShopView of(ShopSettings s) {
        return new ShopView(s.getName(), s.getPhone(), s.getWhatsapp(), s.getEmail(), s.getAddress(), s.getInstagram(),
                s.getDeliveryFee(), s.getFreeDeliveryAbove(), s.getDeliveryDays(), s.getGstPercent());
    }
}
