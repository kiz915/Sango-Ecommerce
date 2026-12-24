package com.sangofiora.backend.controller;

import com.sangofiora.backend.dto.ProductView;
import com.sangofiora.backend.model.ProductImage;
import com.sangofiora.backend.repository.ProductImageRepository;
import org.springframework.data.domain.Sort;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import com.sangofiora.backend.model.Product;
import com.sangofiora.backend.service.ProductService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/products")
@RequiredArgsConstructor
public class ProductController {

    private final ProductService productService;
    private final ProductImageRepository images;

    @GetMapping
    public List<ProductView> getProducts(@RequestParam(required = false) String category,
                                         @RequestParam(required = false) String search) {
        List<Product> found;
        if (search != null && !search.isBlank()) found = productService.searchProducts(search);
        else if (category != null && !category.isBlank()) found = productService.getProductsByCategory(category);
        else found = productService.getAllActiveProducts();

        Map<UUID, List<ProductView.Image>> byProduct = images
                .findAll(Sort.by("position")).stream()
                .collect(Collectors.groupingBy(ProductImage::getProductId,
                        Collectors.mapping(ProductController::view, Collectors.toList())));
        return found.stream().map(p -> ProductView.of(p, byProduct.getOrDefault(p.getId(), List.of()))).toList();
    }

    @GetMapping("/{slug}")
    public ResponseEntity<ProductView> getProductBySlug(@PathVariable String slug) {
        return productService.getProductBySlug(slug)
                .filter(p -> Boolean.TRUE.equals(p.getIsActive()))
                .map(p -> ProductView.of(p, images.findByProductIdOrderByPosition(p.getId()).stream()
                        .map(ProductController::view).toList()))
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/categories")
    public List<String> getCategories() {
        return productService.getAllCategories();
    }

    private static ProductView.Image view(ProductImage i) {
        return new ProductView.Image(i.getUrl(), i.getAltText(), i.isCutout());
    }
}
