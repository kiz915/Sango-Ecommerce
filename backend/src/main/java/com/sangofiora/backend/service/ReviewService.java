package com.sangofiora.backend.service;

import com.sangofiora.backend.model.Order;
import com.sangofiora.backend.model.OrderItem;
import com.sangofiora.backend.model.Product;
import com.sangofiora.backend.model.Review;
import com.sangofiora.backend.repository.OrderRepository;
import com.sangofiora.backend.repository.ProductRepository;
import com.sangofiora.backend.repository.ReviewRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ReviewService {

    public record PublicReview(String name, int rating, String body, String reply, OffsetDateTime createdAt) {}

    public record AdminReview(UUID id, String product, String slug, String orderId, String name, int rating, String body, String reply,
                              Review.Status status, OffsetDateTime createdAt) {}

    private final ReviewRepository reviews;
    private final OrderRepository orders;
    private final ProductRepository products;
    private final Audit audit;

    @Transactional(readOnly = true)
    public List<PublicReview> published(String slug) {
        return products.findBySlug(slug).map(p -> reviews
                .findByProductIdAndStatusOrderByCreatedAtDesc(p.getId(), Review.Status.PUBLISHED).stream()
                .map(r -> new PublicReview(r.getCustomerName(), r.getRating(), r.getBody(), r.getReply(), r.getCreatedAt())).toList())
                .orElse(List.of());
    }

    /** The order's private id proves the purchase. */
    @Transactional
    public void add(UUID orderId, String slug, int rating, String body) {
        Order order = orders.findByIdWithLock(orderId).orElseThrow();
        if (!OrderService.DELIVERED.equals(order.getStatus())) {
            throw new IllegalStateException("You can review a plant after it is delivered.");
        }
        UUID productId = order.getItems().stream().filter(i -> slug.equals(i.getProductSlug())).findFirst()
                .map(OrderItem::getProductId).orElseThrow();
        if (reviews.existsByOrderIdAndProductId(orderId, productId)) {
            throw new IllegalStateException("You have already reviewed this plant.");
        }
        reviews.save(Review.builder().orderId(orderId).productId(productId).rating(rating)
                .customerName(order.getCustomerName().split(" ")[0]).body(body == null ? "" : body.trim())
                .status(Review.Status.PENDING).build());
    }

    @Transactional(readOnly = true)
    public List<String> reviewedSlugs(UUID orderId) {
        return reviews.findByOrderId(orderId).stream()
                .map(r -> products.findById(r.getProductId()).map(Product::getSlug).orElse("")).toList();
    }

    @Transactional(readOnly = true)
    public List<AdminReview> all() {
        return reviews.findAll(Sort.by(Sort.Direction.DESC, "createdAt")).stream().map(r -> {
            Product p = products.findById(r.getProductId()).orElse(null);
            return new AdminReview(r.getId(), p == null ? "Deleted product" : p.getName() + ", " + p.getSize(), p == null ? null : p.getSlug(),
                    orders.findById(r.getOrderId()).map(Order::getOrderId).orElse(""), r.getCustomerName(), r.getRating(), r.getBody(),
                    r.getReply(), r.getStatus(), r.getCreatedAt());
        }).toList();
    }

    @Transactional
    public void moderate(UUID id, Review.Status status, String reply) {
        Review r = reviews.findById(id).orElseThrow();
        r.setStatus(status);
        r.setReply(reply == null || reply.isBlank() ? null : reply.trim());
        audit.record("Review " + status.name().toLowerCase(), r.getRating() + " stars from " + r.getCustomerName());
    }
}
