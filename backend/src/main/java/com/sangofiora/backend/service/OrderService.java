package com.sangofiora.backend.service;

import com.sangofiora.backend.dto.CheckoutRequest;
import com.sangofiora.backend.dto.CouponValidationResponse;
import com.sangofiora.backend.dto.Quote;
import com.sangofiora.backend.dto.QuoteRequest;
import com.sangofiora.backend.model.*;
import com.sangofiora.backend.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;

/** Order state and stock. Every method here is one database transaction; no network calls are made inside. */
@Service
@RequiredArgsConstructor
@Slf4j
public class OrderService {

    public static final String PENDING = "Pending Payment";
    public static final String PLACED = "Order Placed";
    public static final String CANCELLED = "Cancelled";
    public static final String SHIPPED = "Shipped";
    public static final String DELIVERED = "Delivered";
    /** The path of a paid order, in sequence. */
    public static final List<String> STEPS = List.of(PLACED, "Packed", SHIPPED, DELIVERED);

    private static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");
    private static final SecureRandom RANDOM = new SecureRandom();

    private final OrderRepository orders;
    private final ProductRepository products;
    private final CouponRepository coupons;
    private final ShopSettingsRepository settings;
    private final PaymentEventRepository events;
    private final CouponService couponService;
    private final EmailService emails;

    @Transactional(readOnly = true)
    public Quote quote(QuoteRequest request) {
        List<Quote.Line> lines = new ArrayList<>();
        merge(request.items()).forEach((slug, qty) -> products.findBySlug(slug)
                .filter(p -> Boolean.TRUE.equals(p.getIsActive()))
                .ifPresent(p -> lines.add(line(p, qty))));
        return price(lines, request.couponCode(), request.email());
    }

    @Transactional(readOnly = true)
    public UUID find(String orderId, String phone) {
        return orders.findByOrderIdIgnoreCaseAndCustomerPhone(orderId.trim(), phone).map(Order::getId)
                .orElseThrow(() -> new IllegalStateException("No order matches this number and phone."));
    }

    /** Reserves stock and saves the order as unpaid. */
    @Transactional
    public Order create(CheckoutRequest r, UUID userId) {
        List<Quote.Line> lines = new ArrayList<>();
        List<OrderItem> items = new ArrayList<>();
        // merge() sorts by slug, so two orders always lock products in the same sequence and cannot deadlock
        merge(r.items()).forEach((slug, qty) -> {
            Product p = products.findBySlugWithLock(slug)
                    .filter(x -> Boolean.TRUE.equals(x.getIsActive()))
                    .orElseThrow(() -> new IllegalStateException("An item in your cart is no longer available."));
            Quote.Line line = line(p, qty);
            if (line.available() < qty) {
                throw new IllegalStateException(line.available() == 0
                        ? p.getName() + " is sold out."
                        : "Only " + line.available() + " of " + p.getName() + " left.");
            }
            p.setStock(p.getStock() - qty);
            if (p.getStock() == 0) p.setIsSoldOut(true);
            lines.add(line);
            items.add(OrderItem.builder().productId(p.getId()).productName(p.getName()).productSlug(slug)
                    .productImage(p.getImage()).productVariant(p.getVariant()).productCategory(p.getCategory())
                    .size(p.getSize()).price(p.getPrice()).mrp(p.getMrp()).qty(qty).build());
        });

        Coupon coupon = blank(r.couponCode()) ? null : coupons.findByCodeWithLock(r.couponCode().trim()).orElse(null);
        Quote quote = price(lines, r.couponCode(), r.email());
        if (!blank(r.couponCode()) && quote.couponCode() == null) {
            // Never charge more than the customer was shown
            throw new IllegalStateException(quote.couponMessage());
        }
        if (coupon != null) coupon.setTimesUsed((coupon.getTimesUsed() == null ? 0 : coupon.getTimesUsed()) + 1);

        ShopSettings shop = settings.current();
        Order order = Order.builder()
                .orderId(newOrderId()).userId(userId).idempotencyKey(r.idempotencyKey())
                .customerName(r.name().trim()).customerPhone(r.phone()).customerEmail(r.email().trim().toLowerCase(Locale.ROOT))
                .shippingAddress(r.address().trim()).landmark(r.landmark()).pincode(r.pincode())
                .city(r.city().trim()).state(r.state().trim()).gstin(blank(r.gstin()) ? null : r.gstin())
                .paymentMethod("ONLINE").paymentStatus("Pending").status(PENDING).statusStep(0)
                .subtotal(quote.subtotal()).mrpTotal(quote.subtotal()).mrpSavings(0)
                .couponCode(quote.couponCode()).couponDiscount(quote.couponDiscount())
                .volumeDiscount(0).volumeDiscountPercent(0)
                .deliveryFee(quote.deliveryFee()).gstAmount(quote.gstIncluded()).netTotal(quote.total())
                .paymentExpiresAt(OffsetDateTime.now().plusMinutes(Math.max(16, shop.getPaymentWindowMinutes())))
                .estDeliveryDate(OffsetDateTime.now(INDIA).plusDays(shop.getDeliveryDays())
                        .format(DateTimeFormatter.ofPattern("EEE, dd MMM", Locale.ENGLISH)))
                .build();
        items.forEach(i -> i.setOrder(order));
        order.getItems().addAll(items);
        return orders.save(order);
    }

    @Transactional
    public Order attachLink(UUID id, RazorpayClient.Link link) {
        Order order = orders.findByIdWithLock(id).orElseThrow();
        order.setPaymentLinkId(link.id());
        order.setPaymentLinkUrl(link.url());
        return order;
    }

    /** Safe to call any number of times: from the webhook, the order page and the expiry job. */
    @Transactional
    public Order confirmPaid(String orderId, RazorpayClient.Payment payment) {
        Order order = orders.findByOrderIdWithLock(orderId).orElseThrow(() -> new NoSuchElementException(orderId));
        if (order.getPaidAt() != null) return order;

        order.setTxnId(payment.id());
        order.setPaidAt(OffsetDateTime.now());
        if (!"INR".equals(payment.currency()) || payment.amount() != order.getNetTotal() * 100L) {
            log.error("Order {} was paid {} {} but costs {}", orderId, payment.amount(), payment.currency(), order.getNetTotal());
            order.setPaymentStatus("Amount mismatch");
            order.setTrackingNotes("The amount paid does not match the order. Needs a manual check.");
        } else if (CANCELLED.equals(order.getStatus())) {
            // The stock has already gone back on sale
            log.error("Order {} was paid after it was cancelled: refund due", orderId);
            order.setPaymentStatus("Refund due");
        } else {
            order.setPaymentStatus("Paid");
            order.setStatus(PLACED);
            order.setStatusStep(1);
            order.setTrackingNotes("Payment received. We are preparing your order.");
            emails.orderPlaced(order);
        }
        return order;
    }

    /** @return false if this event was already handled */
    @Transactional
    public boolean handlePaidEvent(String eventId, String type, String orderId, RazorpayClient.Payment payment) {
        if (events.existsById(eventId)) return false;
        events.save(new PaymentEvent(eventId, type));
        confirmPaid(orderId, payment);
        return true;
    }

    /** Cancels an unpaid order and puts its stock and coupon use back. Does nothing in any other state. */
    @Transactional
    public void releaseUnpaid(UUID id, String note) {
        Order order = orders.findByIdWithLock(id).orElseThrow();
        if (!PENDING.equals(order.getStatus()) || order.getPaidAt() != null) return;
        restock(order);
        if (order.getCouponCode() != null) {
            coupons.findByCodeWithLock(order.getCouponCode())
                    .ifPresent(c -> c.setTimesUsed(Math.max(0, c.getTimesUsed() - 1)));
        }
        order.setStatus(CANCELLED);
        order.setStatusStep(0);
        order.setTrackingNotes(note);
    }

    void restock(Order order) {
        order.getItems().stream().filter(i -> i.getProductId() != null).sorted(Comparator.comparing(OrderItem::getProductSlug)).forEach(i ->
                products.findByIdWithLock(i.getProductId()).ifPresent(p -> {
                    if (p.getStock() == 0) p.setIsSoldOut(false);
                    p.setStock(p.getStock() + i.getQty());
                }));
    }

    private Quote price(List<Quote.Line> lines, String code, String email) {
        ShopSettings shop = settings.current();
        int subtotal = lines.stream().mapToInt(l -> l.price() * l.qty()).sum();
        int discount = 0;
        String applied = null, message = null;
        if (!blank(code)) {
            CouponValidationResponse c = couponService.validateCoupon(code, subtotal, email);
            message = c.getMessage();
            if (c.isValid()) {
                applied = c.getCode();
                discount = c.getDiscountAmount();
            }
        }
        int delivery = lines.isEmpty() || subtotal >= shop.getFreeDeliveryAbove() ? 0 : shop.getDeliveryFee();
        int goods = subtotal - discount;
        int gst = Math.round(goods * (float) shop.getGstPercent() / (100 + shop.getGstPercent()));
        return new Quote(lines, subtotal, applied, discount, message, delivery, shop.getFreeDeliveryAbove(), gst, goods + delivery);
    }

    private static Quote.Line line(Product p, int qty) {
        int available = Boolean.TRUE.equals(p.getIsSoldOut()) || p.getStock() == null ? 0 : Math.max(0, p.getStock());
        return new Quote.Line(p.getSlug(), p.getName(), p.getSize(), p.getImage(), p.getPrice(), qty, available);
    }

    private static SortedMap<String, Integer> merge(List<CheckoutRequest.Item> items) {
        SortedMap<String, Integer> bySlug = new TreeMap<>();
        items.forEach(i -> bySlug.merge(i.slug(), i.qty(), Integer::sum));
        return bySlug;
    }

    private String newOrderId() {
        String id;
        do id = "SANGO-" + (10_000_000 + RANDOM.nextInt(90_000_000));
        while (orders.findByOrderId(id).isPresent());
        return id;
    }

    private static boolean blank(String s) { return s == null || s.isBlank(); }
}
