package com.sangofiora.backend.repository;

import com.sangofiora.backend.model.Order;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface OrderRepository extends JpaRepository<Order, UUID> {

    Optional<Order> findByOrderId(String orderId);

    Optional<Order> findByIdempotencyKey(String idempotencyKey);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Order o WHERE o.id = :id")
    Optional<Order> findByIdWithLock(@Param("id") UUID id);

    long countByCustomerEmailIgnoreCaseAndStatusNot(String customerEmail, String status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Order o WHERE o.orderId = :orderId")
    Optional<Order> findByOrderIdWithLock(@Param("orderId") String orderId);

    @Query("SELECT o.id FROM Order o WHERE o.status = 'Pending Payment' AND o.paidAt IS NULL AND o.paymentExpiresAt < :before")
    List<UUID> findUnpaidExpiredBefore(@Param("before") java.time.OffsetDateTime before);

    @Query("SELECT o FROM Order o WHERE (:status = '' OR o.status = :status) AND (:q = '' "
            + "OR LOWER(o.orderId) LIKE CONCAT('%', :q, '%') OR LOWER(o.customerName) LIKE CONCAT('%', :q, '%') "
            + "OR o.customerPhone LIKE CONCAT('%', :q, '%') OR LOWER(o.customerEmail) LIKE CONCAT('%', :q, '%'))")
    org.springframework.data.domain.Page<Order> search(@Param("status") String status, @Param("q") String q,
                                                       org.springframework.data.domain.Pageable page);

    List<Order> findByPaidAtAfter(java.time.OffsetDateTime after);

    Optional<Order> findByOrderIdIgnoreCaseAndCustomerPhone(String orderId, String customerPhone);

    long countByStatus(String status);

    long countByPaymentStatusIn(java.util.Collection<String> paymentStatuses);
}
