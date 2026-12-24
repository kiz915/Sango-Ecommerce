package com.sangofiora.backend.service;

import com.sangofiora.backend.model.Order;
import com.sangofiora.backend.model.Product;
import com.sangofiora.backend.model.Review;
import com.sangofiora.backend.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");
    private static final int LOW_STOCK = 3;

    public record Day(LocalDate date, int sales, int orders) {}

    public record Seller(String name, String size, int qty) {}

    public record LowStock(UUID id, String name, String size, int stock) {}

    public record Dashboard(List<Day> days, List<Seller> bestSellers, List<LowStock> lowStock, long toPack, long packed, long shipped,
                            long paymentProblems, long newReviews, long newMessages, boolean emailReady) {}

    private final OrderRepository orders;
    private final ProductRepository products;
    private final ReviewRepository reviews;
    private final EnquiryRepository enquiries;
    private final EmailService emails;

    @Transactional(readOnly = true)
    public Dashboard last30Days() {
        LocalDate first = LocalDate.now(INDIA).minusDays(29);
        Map<LocalDate, int[]> byDay = new TreeMap<>();
        for (int i = 0; i < 30; i++) byDay.put(first.plusDays(i), new int[2]);
        Map<String, Seller> sellers = new HashMap<>();
        for (Order o : orders.findByPaidAtAfter(first.atStartOfDay(INDIA).toOffsetDateTime())) {
            if (OrderService.PENDING.equals(o.getStatus()) || OrderService.CANCELLED.equals(o.getStatus())) continue;
            int[] day = byDay.get(o.getPaidAt().atZoneSameInstant(INDIA).toLocalDate());
            if (day == null) continue;
            day[0] += o.getNetTotal() - (o.getRefundedAmount() == null ? 0 : o.getRefundedAmount());
            day[1]++;
            o.getItems().forEach(i -> sellers.merge(i.getProductSlug(), new Seller(i.getProductName(), i.getSize(), i.getQty()),
                    (a, b) -> new Seller(a.name(), a.size(), a.qty() + b.qty())));
        }
        return new Dashboard(
                byDay.entrySet().stream().map(e -> new Day(e.getKey(), e.getValue()[0], e.getValue()[1])).toList(),
                sellers.values().stream().sorted(Comparator.comparingInt(Seller::qty).reversed()).limit(5).toList(),
                products.findByIsActiveTrueAndStockLessThanEqualOrderByStock(LOW_STOCK).stream()
                        .map(p -> new LowStock(p.getId(), p.getName(), p.getSize(), p.getStock())).toList(),
                orders.countByStatus(OrderService.PLACED), orders.countByStatus("Packed"), orders.countByStatus(OrderService.SHIPPED),
                orders.countByPaymentStatusIn(List.of("Amount mismatch", "Refund due", "Refunding")),
                reviews.countByStatus(Review.Status.PENDING), enquiries.countByIsResolvedFalse(), emails.configured());
    }
}
