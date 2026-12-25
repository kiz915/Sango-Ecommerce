package com.sangofiora.backend.controller;

import com.sangofiora.backend.dto.ProductInput;
import com.sangofiora.backend.dto.ProductView;
import com.sangofiora.backend.model.*;
import com.sangofiora.backend.repository.*;
import com.sangofiora.backend.security.UserPrincipal;
import com.sangofiora.backend.service.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/** Everything under /api/admin needs an admin account with the second login step done (see SecurityConfig). */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private static final String WEB_LINK = "|https://.+";

    public record Orders(List<Order> items, long total, int pages) {}

    public record OrderChange(@Size(max = 40) String status, @Size(max = 80) String courier, @Size(max = 80) String trackingNumber,
                              @Size(max = 500) @Pattern(regexp = WEB_LINK, message = "The tracking link must start with https://") String trackingUrl,
                              @Size(max = 40) String estDeliveryDate) {}

    public record Refund(@NotNull Integer amount, @NotNull Integer alreadyRefunded, boolean cancel, boolean restock) {}

    public record Bulk(@NotEmpty @Size(max = 500) List<UUID> ids, Boolean active,
                       @Min(value = -90, message = "Use a number from -90 to 200") @Max(value = 200, message = "Use a number from -90 to 200") Integer pricePercent) {}

    public record CouponInput(
            @NotBlank(message = "Enter a code") @Pattern(regexp = "[A-Za-z0-9]{3,20}", message = "Use 3 to 20 letters and numbers") String code,
            @NotNull(message = "Enter the discount") @Min(1) @Max(value = 90, message = "Up to 90%") Integer percent,
            @Size(max = 100) String label, @NotNull @Min(0) @Max(1_000_000) Integer minSubtotal, @Min(1) Integer usageLimit,
            OffsetDateTime expiresAt, boolean firstTimeOnly, boolean active) {}

    public record Moderation(@NotNull Review.Status status, @Size(max = 1000) String reply) {}

    public record PageInput(@NotBlank(message = "Enter a title") @Size(max = 100) String title,
                            @NotBlank(message = "Write the page text") @Size(max = 50_000) String body) {}

    public record SettingsInput(
            @NotBlank(message = "Enter the shop name") @Size(max = 100) String name, @Size(max = 30) String phone, @Size(max = 30) String whatsapp,
            @Email(message = "Check this email address") @Size(max = 200) String email, @Size(max = 300) String address,
            @Size(max = 300) @Pattern(regexp = WEB_LINK, message = "The link must start with https://") String instagram,
            @NotNull @Min(0) @Max(10_000) Integer deliveryFee, @NotNull @Min(0) @Max(1_000_000) Integer freeDeliveryAbove,
            @NotNull @Min(0) @Max(28) Integer gstPercent,
            @NotNull @Min(value = 16, message = "Razorpay needs at least 16 minutes") @Max(value = 40, message = "Use up to 40 minutes") Integer paymentWindowMinutes,
            @NotNull @Min(1) @Max(60) Integer deliveryDays) {}

    private final ProductService products;
    private final MediaStore media;
    private final OrderRepository orders;
    private final AdminOrderService adminOrders;
    private final CouponRepository coupons;
    private final EnquiryRepository enquiries;
    private final ReviewService reviews;
    private final SitePageRepository pages;
    private final ShopSettingsRepository settings;
    private final ActivityLogRepository activity;
    private final DashboardService dashboard;
    private final BackupService backups;
    private final Audit audit;

    @GetMapping("/me")
    public Map<String, String> me(@AuthenticationPrincipal UserPrincipal user) {
        return Map.of("email", user.getEmail() == null ? "" : user.getEmail());
    }

    @GetMapping("/dashboard")
    public DashboardService.Dashboard dashboard() {
        return dashboard.last30Days();
    }

    // Products

    @GetMapping("/products")
    public List<ProductView> products() {
        return products.all();
    }

    @PostMapping("/products")
    public ProductView addProduct(@Valid @RequestBody ProductInput input) {
        return products.create(input);
    }

    @PutMapping("/products/{id}")
    public ProductView saveProduct(@PathVariable UUID id, @Valid @RequestBody ProductInput input) {
        return products.update(id, input);
    }

    @PostMapping("/products/bulk")
    public void bulk(@Valid @RequestBody Bulk b) {
        if (b.active() != null) products.setActive(b.ids(), b.active());
        if (b.pricePercent() != null) products.changePrices(b.ids(), b.pricePercent());
    }

    @PostMapping("/media")
    public MediaStore.Stored upload(@RequestParam MultipartFile file) throws IOException {
        return media.save(file.getBytes());
    }

    // Orders

    @GetMapping("/orders")
    public Orders orders(@RequestParam(defaultValue = "") String status, @RequestParam(defaultValue = "") String q,
                         @RequestParam(defaultValue = "0") int page) {
        Page<Order> found = orders.search(status, q.trim().toLowerCase(Locale.ROOT),
                PageRequest.of(Math.max(0, page), 25, Sort.by(Sort.Direction.DESC, "createdAt")));
        return new Orders(found.getContent(), found.getTotalElements(), found.getTotalPages());
    }

    @GetMapping("/orders/{id}")
    public Order order(@PathVariable UUID id) {
        return orders.findById(id).orElseThrow();
    }

    @PutMapping("/orders/{id}")
    public Order saveOrder(@PathVariable UUID id, @Valid @RequestBody OrderChange c) {
        return adminOrders.update(id, new AdminOrderService.Change(c.status(), c.courier(), c.trackingNumber(), c.trackingUrl(), c.estDeliveryDate()));
    }

    @PostMapping("/orders/{id}/refund")
    public Order refund(@PathVariable UUID id, @Valid @RequestBody Refund r) {
        return adminOrders.refund(id, r.amount(), r.alreadyRefunded(), r.cancel(), r.restock());
    }

    // Coupons

    @GetMapping("/coupons")
    public List<Coupon> coupons() {
        return coupons.findAll(Sort.by(Sort.Direction.DESC, "createdAt"));
    }

    @PostMapping("/coupons")
    @Transactional
    public Coupon addCoupon(@Valid @RequestBody CouponInput in) {
        if (coupons.findByCodeWithLock(in.code()).isPresent()) throw new IllegalStateException("There is already a coupon with this code.");
        return save(Coupon.builder().code(in.code().toUpperCase(Locale.ROOT)).timesUsed(0).build(), in);
    }

    /** The code itself never changes, because past orders refer to it. */
    @PutMapping("/coupons/{code}")
    @Transactional
    public Coupon saveCoupon(@PathVariable String code, @Valid @RequestBody CouponInput in) {
        return save(coupons.findByCodeWithLock(code).orElseThrow(), in);
    }

    private Coupon save(Coupon c, CouponInput in) {
        c.setPercent(in.percent());
        c.setLabel(in.label() == null || in.label().isBlank() ? in.percent() + "% off" : in.label().trim());
        c.setMinSubtotal(in.minSubtotal());
        c.setUsageLimit(in.usageLimit());
        c.setExpiresAt(in.expiresAt());
        c.setFirstTimeOnly(in.firstTimeOnly());
        c.setIsActive(in.active());
        audit.record("Saved coupon", c.getCode() + ": " + in.percent() + "%, " + (in.active() ? "on" : "off"));
        return coupons.save(c);
    }

    // Messages and reviews

    @GetMapping("/enquiries")
    public List<Enquiry> enquiries() {
        return enquiries.findAllByOrderByCreatedAtDesc();
    }

    @PutMapping("/enquiries/{id}")
    @Transactional
    public void resolve(@PathVariable UUID id, @RequestParam boolean resolved) {
        enquiries.findById(id).orElseThrow().setIsResolved(resolved);
    }

    @GetMapping("/reviews")
    public List<ReviewService.AdminReview> reviews() {
        return reviews.all();
    }

    @PutMapping("/reviews/{id}")
    public void moderate(@PathVariable UUID id, @Valid @RequestBody Moderation m) {
        reviews.moderate(id, m.status(), m.reply());
    }

    // Pages, settings and history

    @GetMapping("/pages")
    public List<SitePage> pages() {
        return pages.findAll(Sort.by("position"));
    }

    @PutMapping("/pages/{slug}")
    @Transactional
    public SitePage savePage(@PathVariable String slug, @Valid @RequestBody PageInput in) {
        SitePage p = pages.findById(slug).orElseThrow();
        p.setTitle(in.title().trim());
        p.setBody(in.body());
        audit.record("Changed page", slug);
        return p;
    }

    @GetMapping("/settings")
    public ShopSettings settings() {
        return settings.current();
    }

    @PutMapping("/settings")
    @Transactional
    public ShopSettings saveSettings(@Valid @RequestBody SettingsInput in) {
        ShopSettings s = settings.current();
        s.setName(in.name().trim());
        s.setPhone(clean(in.phone()));
        s.setWhatsapp(clean(in.whatsapp()));
        s.setEmail(clean(in.email()));
        s.setAddress(clean(in.address()));
        s.setInstagram(clean(in.instagram()));
        s.setDeliveryFee(in.deliveryFee());
        s.setFreeDeliveryAbove(in.freeDeliveryAbove());
        s.setGstPercent(in.gstPercent());
        s.setPaymentWindowMinutes(in.paymentWindowMinutes());
        s.setDeliveryDays(in.deliveryDays());
        audit.record("Changed settings", "delivery \u20b9" + in.deliveryFee() + ", free above \u20b9" + in.freeDeliveryAbove() + ", GST " + in.gstPercent() + "%");
        return settings.save(s);
    }

    @GetMapping("/backup")
    public BackupService.Status backup() {
        return backups.status();
    }

    /** A POST, because it is written to the history. */
    @PostMapping(value = "/backup", produces = "application/sql;charset=UTF-8")
    public String downloadBackup() {
        String copy = backups.create();
        audit.record("Downloaded a backup", "customer data included");
        return copy;
    }

    @GetMapping("/activity")
    public List<ActivityLog> activity() {
        return activity.findTop200ByOrderByCreatedAtDesc();
    }

    private static String clean(String s) { return s == null || s.isBlank() ? null : s.trim(); }
}
