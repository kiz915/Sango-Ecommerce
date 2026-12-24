package com.sangofiora.backend.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.OffsetDateTime;

/** About, delivery, returns, privacy and terms: edited in the admin, written in Markdown. */
@Entity
@Table(name = "site_pages")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SitePage {
    @Id
    private String slug;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String body;

    @Column(nullable = false)
    private int position;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private OffsetDateTime updatedAt;
}
