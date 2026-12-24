package com.sangofiora.backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.util.List;

public record CheckoutRequest(
        @NotBlank @Size(max = 80) String idempotencyKey,
        @NotBlank(message = "Enter your full name") @Size(min = 2, max = 120, message = "Enter your full name") String name,
        @NotBlank(message = "Enter your mobile number")
        @Pattern(regexp = "[6-9][0-9]{9}", message = "Enter a 10-digit mobile number") String phone,
        @NotBlank(message = "Enter your email") @Email(message = "Enter a valid email") @Size(max = 200) String email,
        @NotBlank(message = "Enter your address") @Size(min = 8, max = 500, message = "Enter your full address") String address,
        @Size(max = 120) String landmark,
        @NotBlank(message = "Enter your pincode")
        @Pattern(regexp = "[1-9][0-9]{5}", message = "Enter a 6-digit pincode") String pincode,
        @NotBlank(message = "Enter your city") @Size(max = 80) String city,
        @NotBlank(message = "Enter your state") @Size(max = 80) String state,
        @Pattern(regexp = "|[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]", message = "Enter a valid GSTIN") String gstin,
        @Size(max = 40) String couponCode,
        @NotEmpty(message = "Your cart is empty") @Size(max = 60) List<@Valid Item> items) {

    public record Item(@NotBlank @Size(max = 200) String slug, @Min(1) @Max(50) int qty) {}
}
