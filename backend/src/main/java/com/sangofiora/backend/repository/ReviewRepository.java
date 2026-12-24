package com.sangofiora.backend.repository;

import com.sangofiora.backend.model.Review;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.*;

public interface ReviewRepository extends JpaRepository<Review, UUID> {
    List<Review> findByProductIdAndStatusOrderByCreatedAtDesc(UUID productId, Review.Status status);

    boolean existsByOrderIdAndProductId(UUID orderId, UUID productId);

    List<Review> findByOrderId(UUID orderId);

    long countByStatus(Review.Status status);

    interface Rating {
        UUID getProductId();
        Double getAverage();
        Long getCount();
    }

    @Query("SELECT r.productId AS productId, AVG(r.rating) AS average, COUNT(r) AS count FROM Review r "
            + "WHERE r.status = com.sangofiora.backend.model.Review.Status.PUBLISHED GROUP BY r.productId")
    List<Rating> ratings();
}
