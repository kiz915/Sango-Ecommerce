package com.sangofiora.backend.controller;

import com.sangofiora.backend.dto.ProductView;
import com.sangofiora.backend.service.ProductService;
import com.sangofiora.backend.service.ReviewService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/products")
@RequiredArgsConstructor
public class ProductController {

    private final ProductService products;
    private final ReviewService reviews;

    @GetMapping
    public List<ProductView> list(@RequestParam(required = false) String category, @RequestParam(required = false) String search) {
        return products.list(category, search);
    }

    @GetMapping("/{slug}")
    public ResponseEntity<ProductView> one(@PathVariable String slug) {
        return products.active(slug).map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{slug}/reviews")
    public List<ReviewService.PublicReview> reviews(@PathVariable String slug) {
        return reviews.published(slug);
    }

    @GetMapping("/categories")
    public List<String> categories() {
        return products.categories();
    }
}
