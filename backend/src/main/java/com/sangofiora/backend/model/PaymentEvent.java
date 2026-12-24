package com.sangofiora.backend.model;

import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.domain.Persistable;

import java.time.OffsetDateTime;

/** One row per processed Razorpay webhook event, so a repeated delivery is ignored. */
@Entity
@Table(name = "payment_events")
@Getter
@NoArgsConstructor
public class PaymentEvent implements Persistable<String> {
    @Id
    @Column(name = "event_id")
    private String eventId;

    @Column(name = "event_type")
    private String eventType;

    @Column(name = "received_at")
    private OffsetDateTime receivedAt = OffsetDateTime.now();

    public PaymentEvent(String eventId, String eventType) {
        this.eventId = eventId;
        this.eventType = eventType;
    }

    @Override
    public String getId() { return eventId; }

    /** Always insert, so two simultaneous deliveries collide on the key instead of overwriting. */
    @Override
    public boolean isNew() { return true; }
}
