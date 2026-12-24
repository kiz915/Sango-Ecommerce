package com.sangofiora.backend.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sangofiora.backend.config.AppProperties;
import com.sangofiora.backend.model.EmailMessage;
import com.sangofiora.backend.model.Enquiry;
import com.sangofiora.backend.model.Order;
import com.sangofiora.backend.model.ShopSettings;
import com.sangofiora.backend.repository.EmailMessageRepository;
import com.sangofiora.backend.repository.ShopSettingsRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.text.NumberFormat;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Saves emails next to the change that causes them and sends them in the background, with retries. */
@Service
@RequiredArgsConstructor
@Slf4j
public class EmailService {

    private static final int MAX_ATTEMPTS = 6;

    private final EmailMessageRepository messages;
    private final ShopSettingsRepository settings;
    private final AppProperties properties;
    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    public boolean configured() {
        AppProperties.Mail mail = properties.getMail();
        return !mail.getApiKey().isBlank() && !mail.getFrom().isBlank();
    }

    public void orderPlaced(Order o) {
        ShopSettings shop = settings.current();
        toCustomer("placed", o, "Order " + o.getOrderId() + " is confirmed",
                "Thank you, " + first(o) + ". We received your payment of " + money(o.getNetTotal()) + " and are preparing your plants."
                        + (o.getEstDeliveryDate() == null ? "" : " They should arrive by " + o.getEstDeliveryDate() + "."));
        if (shop.getEmail() != null) {
            queue("owner:" + o.getOrderId(), shop.getEmail(), "New order " + o.getOrderId() + ", " + money(o.getNetTotal()),
                    page("New order", o.getCustomerName() + " from " + o.getCity() + " paid " + money(o.getNetTotal()) + ". Open the admin to pack it.", o, null, null));
        }
    }

    public void shipped(Order o) {
        String how = o.getCourier() == null ? "" : " with " + o.getCourier()
                + (o.getTrackingNumber() == null ? "" : ", tracking number " + o.getTrackingNumber());
        toCustomer("shipped", o, "Order " + o.getOrderId() + " is on its way", "Your plants left our store" + how + ".");
    }

    public void delivered(Order o) {
        toCustomer("delivered", o, "How are your new plants?",
                "Your order was delivered. If anything arrived damaged, reply to this email with a photo. If you like your plants, "
                        + "you can review them on your order page.");
    }

    public void refunded(Order o, int amount) {
        toCustomer("refund-" + o.getRefundedAmount(), o, "Refund for order " + o.getOrderId(),
                "We refunded " + money(amount) + " to the account you paid from. Your bank decides how many days it takes to appear.");
    }

    public void enquiry(Enquiry e) {
        ShopSettings shop = settings.current();
        if (shop.getEmail() == null) return;
        queue("enquiry:" + e.getId(), shop.getEmail(), "New message from " + e.getName(),
                page("New message", "From " + e.getName() + ", " + e.getEmail() + (e.getPhone() == null ? "" : ", " + e.getPhone())
                        + ". " + e.getMessage(), null, null, null));
    }

    private void toCustomer(String event, Order o, String subject, String text) {
        if (o.getCustomerEmail() == null || o.getCustomerEmail().isBlank()) return;
        String link = properties.getFrontend().getUrl().replaceAll("/+$", "") + "/order/" + o.getId();
        queue(event + ":" + o.getOrderId(), o.getCustomerEmail(), subject, page(subject, text, o, link, "See your order"));
    }

    private void queue(String key, String to, String subject, String html) {
        // Without a mail account nothing is stored, so switching it on later cannot send a flood of old emails
        if (!configured() || messages.existsByDedupeKey(key)) return;
        messages.save(EmailMessage.builder().dedupeKey(key).recipient(to).subject(subject.replaceAll("[\\r\\n]+", " "))
                .html(html).nextAttemptAt(OffsetDateTime.now()).build());
    }

    @Scheduled(fixedDelay = 15_000, initialDelay = 15_000)
    public void sendWaiting() {
        if (!configured()) return;
        for (EmailMessage m : messages.findTop20BySentAtIsNullAndAttemptsLessThanAndNextAttemptAtBeforeOrderByCreatedAt(
                MAX_ATTEMPTS, OffsetDateTime.now())) {
            m.setAttempts(m.getAttempts() + 1);
            try {
                send(m);
                m.setSentAt(OffsetDateTime.now());
                m.setLastError(null);
            } catch (Exception e) {
                if (e instanceof InterruptedException) Thread.currentThread().interrupt();
                m.setLastError(e.getMessage());
                m.setNextAttemptAt(OffsetDateTime.now().plusMinutes(1L << m.getAttempts()));
                log.warn("Email {} failed (try {}): {}", m.getDedupeKey(), m.getAttempts(), e.getMessage());
            }
            messages.save(m);
        }
    }

    private void send(EmailMessage m) throws Exception {
        AppProperties.Mail mail = properties.getMail();
        ShopSettings shop = settings.current();
        Map<String, Object> body = new java.util.HashMap<>(Map.of("from", mail.getFrom(), "to", List.of(m.getRecipient()),
                "subject", m.getSubject(), "html", m.getHtml()));
        if (shop.getEmail() != null) body.put("reply_to", shop.getEmail());
        HttpRequest request = HttpRequest.newBuilder(URI.create(mail.getBaseUrl() + "/emails"))
                .timeout(Duration.ofSeconds(20))
                .header("Authorization", "Bearer " + mail.getApiKey())
                .header("Content-Type", "application/json")
                .header("Idempotency-Key", m.getId().toString())
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
                .build();
        HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() / 100 != 2) throw new IllegalStateException(response.statusCode() + " " + response.body());
    }

    private String page(String title, String text, Order o, String link, String button) {
        ShopSettings shop = settings.current();
        StringBuilder h = new StringBuilder("<div style=\"max-width:560px;margin:auto;font:16px/1.5 Arial,sans-serif;color:#17211b\">");
        h.append("<h1 style=\"font-size:24px\">").append(esc(title)).append("</h1><p>").append(esc(text)).append("</p>");
        if (o != null) {
            h.append("<table style=\"width:100%;border-collapse:collapse;margin:16px 0\">");
            o.getItems().forEach(i -> h.append(row(i.getProductName() + (i.getSize() == null ? "" : ", " + i.getSize()) + " \u00d7 " + i.getQty(),
                    money(i.getPrice() * i.getQty()))));
            if (o.getDeliveryFee() != null && o.getDeliveryFee() > 0) h.append(row("Delivery", money(o.getDeliveryFee())));
            if (o.getCouponDiscount() != null && o.getCouponDiscount() > 0) h.append(row("Coupon", "-" + money(o.getCouponDiscount())));
            h.append(row("Total", money(o.getNetTotal()))).append("</table>");
        }
        if (link != null) {
            h.append("<p><a href=\"").append(esc(link)).append("\" style=\"display:inline-block;padding:12px 24px;background:#8a3324;color:#fff;text-decoration:none\">")
                    .append(esc(button)).append("</a></p>");
        }
        h.append("<p style=\"color:#56625a;font-size:14px\">").append(esc(shop.getName()));
        if (shop.getPhone() != null) h.append(", ").append(esc(shop.getPhone()));
        return h.append("</p></div>").toString();
    }

    private static String row(String left, String right) {
        return "<tr><td style=\"padding:8px 0;border-bottom:1px solid #d3dad1\">" + esc(left)
                + "</td><td style=\"padding:8px 0;border-bottom:1px solid #d3dad1;text-align:right\">" + esc(right) + "</td></tr>";
    }

    private static String esc(String s) { return s == null ? "" : HtmlUtils.htmlEscape(s); }

    private static String first(Order o) { return o.getCustomerName().split(" ")[0]; }

    private static String money(int rupees) {
        NumberFormat f = NumberFormat.getIntegerInstance(Locale.of("en", "IN"));
        return "\u20b9" + f.format(rupees);
    }
}
