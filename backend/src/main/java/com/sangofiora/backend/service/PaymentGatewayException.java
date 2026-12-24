package com.sangofiora.backend.service;

/** Razorpay could not be reached or refused the request. */
public class PaymentGatewayException extends RuntimeException {
    public PaymentGatewayException(String message, Throwable cause) { super(message, cause); }
}
