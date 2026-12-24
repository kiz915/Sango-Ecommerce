package com.sangofiora.backend.service;

import com.sangofiora.backend.dto.ProductInput;
import com.sangofiora.backend.dto.ProductView;
import com.sangofiora.backend.model.Product;
import com.sangofiora.backend.model.ProductImage;
import com.sangofiora.backend.repository.ProductImageRepository;
import com.sangofiora.backend.repository.ProductRepository;
import com.sangofiora.backend.repository.ReviewRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ProductService {

    private final ProductRepository products;
    private final ProductImageRepository images;
    private final ReviewRepository reviews;
    private final Audit audit;

    @Transactional(readOnly = true)
    public List<ProductView> list(String category, String search) {
        List<Product> found;
        if (search != null && !search.isBlank()) found = products.searchProducts(search.trim());
        else if (category != null && !category.isBlank()) found = products.findByCategoryIgnoreCaseAndIsActiveTrue(category);
        else found = products.findByIsActiveTrue();
        return views(found);
    }

    @Transactional(readOnly = true)
    public Optional<ProductView> active(String slug) {
        return products.findBySlug(slug).filter(p -> Boolean.TRUE.equals(p.getIsActive())).map(p -> views(List.of(p)).getFirst());
    }

    /** For the admin: includes hidden products. */
    @Transactional(readOnly = true)
    public List<ProductView> all() {
        return views(products.findAllByOrderByNameAscSizeAsc());
    }

    public List<String> categories() {
        return products.findDistinctCategories();
    }

    @Transactional
    public ProductView create(ProductInput in) {
        Product p = Product.builder().slug(newSlug(in)).stock(in.stock()).image("").build();
        apply(p, in);
        products.save(p);
        audit.record("Added product", p.getSlug());
        return withPhotos(p, in);
    }

    @Transactional
    public ProductView update(UUID id, ProductInput in) {
        Product p = products.findByIdWithLock(id).orElseThrow();
        String before = "price " + p.getPrice() + ", stock " + p.getStock();
        // Adds the change to the live number, so a sale made while the form was open is not lost
        int change = in.stock() - (in.stockBefore() == null ? p.getStock() : in.stockBefore());
        p.setStock(Math.max(0, p.getStock() + change));
        apply(p, in);
        audit.record("Changed product", p.getSlug() + ": " + before + " to price " + p.getPrice() + ", stock " + p.getStock());
        return withPhotos(p, in);
    }

    /** Hides rather than deletes, because old orders and reviews still point to the product. */
    @Transactional
    public void setActive(List<UUID> ids, boolean active) {
        List<Product> found = products.findAllById(ids);
        found.forEach(p -> p.setIsActive(active));
        audit.record(active ? "Showed products" : "Hid products", slugs(found));
    }

    @Transactional
    public void changePrices(List<UUID> ids, int percent) {
        List<Product> found = products.findAllById(ids);
        found.forEach(p -> {
            p.setPrice(Math.max(1, (int) Math.round(p.getPrice() * (100 + percent) / 100.0)));
            p.setMrp(p.getPrice());
            p.setDiscount(0);
        });
        audit.record("Changed prices by " + percent + "%", slugs(found));
    }

    private static String slugs(List<Product> found) {
        return found.stream().map(Product::getSlug).collect(Collectors.joining(", "));
    }

    private void apply(Product p, ProductInput in) {
        p.setName(in.name().trim());
        p.setVariant(in.variant() == null ? "" : in.variant().trim());
        p.setCategory(in.category().trim());
        p.setSize(in.size().trim());
        p.setPotIncluded(in.potIncluded());
        p.setPrice(in.price());
        p.setComparePrice(in.comparePrice() != null && in.comparePrice() > in.price() ? in.comparePrice() : null);
        // Kept for the older columns that may not be empty
        p.setMrp(in.price());
        p.setDiscount(0);
        p.setDescription(in.description() == null ? "" : in.description().trim());
        p.setIsActive(in.active());
        p.setIsSoldOut(p.getStock() == 0);
    }

    private ProductView withPhotos(Product p, ProductInput in) {
        images.deleteByProductId(p.getId());
        images.flush();
        List<ProductImage> saved = new ArrayList<>();
        for (ProductInput.Photo photo : in.images()) {
            saved.add(images.save(ProductImage.builder().productId(p.getId()).url(photo.url())
                    .altText(photo.alt() == null || photo.alt().isBlank() ? p.getName() : photo.alt().trim())
                    .kind("VIDEO".equals(photo.kind()) ? "VIDEO" : "IMAGE").cutout(photo.cutout()).position(saved.size()).build()));
        }
        p.setImage(saved.stream().filter(i -> "IMAGE".equals(i.getKind())).map(ProductImage::getUrl).findFirst().orElse(""));
        return ProductView.of(p, saved, null);
    }

    private List<ProductView> views(List<Product> found) {
        Map<UUID, List<ProductImage>> photos = (found.size() == 1
                ? images.findByProductIdOrderByPosition(found.getFirst().getId())
                : images.findAll(Sort.by("position"))).stream().collect(Collectors.groupingBy(ProductImage::getProductId));
        Map<UUID, ReviewRepository.Rating> ratings = reviews.ratings().stream()
                .collect(Collectors.toMap(ReviewRepository.Rating::getProductId, Function.identity()));
        return found.stream().map(p -> ProductView.of(p, photos.getOrDefault(p.getId(), List.of()), ratings.get(p.getId()))).toList();
    }

    private String newSlug(ProductInput in) {
        String base = (in.name() + "-" + (in.variant() == null ? "" : in.variant() + "-") + in.size())
                .toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-+|-+$", "");
        if (base.isEmpty()) base = "plant";
        if (base.length() > 150) base = base.substring(0, 150);
        String slug = base;
        for (int n = 2; products.existsBySlug(slug); n++) slug = base + "-" + n;
        return slug;
    }
}
