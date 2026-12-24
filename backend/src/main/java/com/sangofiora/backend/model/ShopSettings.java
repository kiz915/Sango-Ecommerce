package com.sangofiora.backend.model;

import jakarta.persistence.*;
import lombok.*;

/** Single row (id = 1) of shop rules, so fees and rates are data and not code. */
@Entity
@Table(name = "shop_settings")
@Getter
@Setter
@NoArgsConstructor
public class ShopSettings {
    public static final int ID = 1;

    @Id
    private Integer id = ID;

    @Column(name = "delivery_fee", nullable = false)
    private Integer deliveryFee = 99;

    @Column(name = "free_delivery_above", nullable = false)
    private Integer freeDeliveryAbove = 999;

    /** 0 means the shop does not charge GST, and the site does not mention it. */
    @Column(name = "gst_percent", nullable = false)
    private Integer gstPercent = 0;

    /** How long a customer has to pay. Razorpay requires at least 15 minutes. */
    @Column(name = "payment_window_minutes", nullable = false)
    private Integer paymentWindowMinutes = 30;

    @Column(name = "delivery_days", nullable = false)
    private Integer deliveryDays = 4;

    private String name;
    private String phone;
    private String whatsapp;
    private String email;
    private String address;
    private String instagram;
}
