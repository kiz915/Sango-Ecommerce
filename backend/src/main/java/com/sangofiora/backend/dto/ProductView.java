package com.sangofiora.backend.dto;

import com.sangofiora.backend.model.Product;
import com.sangofiora.backend.model.ProductImage;
import com.sangofiora.backend.repository.ReviewRepository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record ProductView(UUID id, String slug, String name, String variant, String category, String size, boolean potIncluded,
                          int price, Integer comparePrice, String description, int stock, boolean active, List<Image> images,
                          Double rating, long reviewCount, OffsetDateTime updatedAt) {

    public record Image(String url, String alt, boolean cutout, String kind) {}

    public static ProductView of(Product p, List<ProductImage> photos, ReviewRepository.Rating rating) {
        boolean soldOut = Boolean.TRUE.equals(p.getIsSoldOut());
        List<Image> images = photos.stream().map(i -> new Image(i.getUrl(), i.getAltText(), i.isCutout(), i.getKind())).toList();
        if (images.isEmpty() && p.getImage() != null && !p.getImage().isBlank()) {
            images = List.of(new Image(p.getImage(), p.getName(), false, "IMAGE"));
        }
        return new ProductView(p.getId(), p.getSlug(), p.getName(), p.getVariant(), p.getCategory(), p.getSize(),
                Boolean.TRUE.equals(p.getPotIncluded()), p.getPrice(), p.getComparePrice(), p.getDescription(),
                soldOut || p.getStock() == null ? 0 : p.getStock(), Boolean.TRUE.equals(p.getIsActive()), images,
                rating == null ? null : Math.round(rating.getAverage() * 10) / 10.0, rating == null ? 0 : rating.getCount(),
                p.getUpdatedAt());
    }
}
