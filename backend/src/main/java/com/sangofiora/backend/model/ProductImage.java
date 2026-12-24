package com.sangofiora.backend.model;

import jakarta.persistence.*;
import lombok.*;

import java.util.UUID;

@Entity
@Table(name = "product_images")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductImage {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "product_id", nullable = false)
    private UUID productId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String url;

    @Column(name = "alt_text")
    private String altText;

    /** IMAGE or VIDEO. */
    @Column(nullable = false, length = 10)
    @Builder.Default
    private String kind = "IMAGE";

    /** 0 is the main photo. */
    @Column(nullable = false)
    private Integer position;

    /** The background has been removed, so the plant can stand on any backdrop. */
    @Column(nullable = false)
    private boolean cutout;
}
