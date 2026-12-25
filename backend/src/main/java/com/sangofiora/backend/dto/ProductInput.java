package com.sangofiora.backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.util.List;

/** What the admin sends when saving a product. */
public record ProductInput(
        @NotBlank(message = "Enter a name") @Size(max = 150) String name,
        @Size(max = 100) String variant,
        @NotBlank(message = "Enter a type, for example Trees") @Size(max = 60) String category,
        @NotBlank(message = "Enter the height, for example 120cm") @Size(max = 40)
        @Pattern(regexp = "(?i)\\s*|.*\\d\\s*(cm|m)\\b.*", message = "Write the height with cm or m, for example 120cm") String size,
        boolean potIncluded,
        @NotNull(message = "Enter a price") @Min(value = 1, message = "The price must be at least \u20b91") @Max(1_000_000) Integer price,
        @Min(1) @Max(1_000_000) Integer comparePrice,
        @Size(max = 4000) String description,
        @NotNull(message = "Enter the stock") @Min(value = 0, message = "Stock cannot be below 0") @Max(100_000) Integer stock,
        Integer stockBefore,
        boolean active,
        @NotNull @Size(max = 20, message = "Up to 20 photos and videos") List<@Valid Photo> images) {

    public record Photo(@NotBlank @Size(max = 1000) @Pattern(regexp = "https?://.+|/(uploads|photos)/.+", message = "Upload the photo first") String url,
                        @Size(max = 200) String alt, boolean cutout, String kind) {}
}
