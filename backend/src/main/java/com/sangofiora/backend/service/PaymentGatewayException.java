package com.sangofiora.backend.service;

import lombok.Getter;

@Getter
public class PaymentGatewayException extends RuntimeException {

    /** True when Razorpay clearly said no, so nothing happened. False when the result is unknown. */
    private final boolean refused;

    public PaymentGatewayException(String message, Throwable cause) {
        this(message, cause, false);
    }

    public PaymentGatewayException(String message, Throwable cause, boolean refused) {
        super(message, cause);
        this.refused = refused;
    }
}
