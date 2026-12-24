package com.sangofiora.backend.dto;

import com.sangofiora.backend.model.Product;

import java.time.OffsetDateTime;
import java.util.List;

public record ProductView(String slug, String name, String variant, String category, String size, boolean potIncluded,
                          int price, String description, int stock, List<Image> images, OffsetDateTime updatedAt) {

    public record Image(String url, String alt, boolean cutout) {}

    public static ProductView of(Product p, List<Image> images) {
        boolean soldOut = Boolean.TRUE.equals(p.getIsSoldOut());
        return new ProductView(p.getSlug(), p.getName(), p.getVariant(), p.getCategory(), p.getSize(),
                Boolean.TRUE.equals(p.getPotIncluded()), p.getPrice(), p.getDescription(),
                soldOut || p.getStock() == null ? 0 : p.getStock(),
                images.isEmpty() ? List.of(new Image(p.getImage(), p.getName(), false)) : images, p.getUpdatedAt());
    }
}
