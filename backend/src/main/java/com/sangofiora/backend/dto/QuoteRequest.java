package com.sangofiora.backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record QuoteRequest(
        @NotNull @Size(max = 60) List<CheckoutRequest.@Valid Item> items,
        @Size(max = 40) String couponCode,
        @Size(max = 200) String email) {
}
