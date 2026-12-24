package com.sangofiora.backend.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.concurrent.atomic.AtomicLong;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 5)
@Slf4j
public class RateLimitingFilter extends OncePerRequestFilter {

    private static final long WINDOW_MS = 60_000L; // 1-minute window
    private static final int MAX_ENTRIES = 50_000;

    // Route-specific limits (requests per minute per IP)
    private static final int LIMIT_ADMIN_SIGNED_OUT = 15;
    private static final int LIMIT_ADMIN = 300;
    private static final int LIMIT_CONTACT = 5;
    private static final int LIMIT_CHECKOUT = 10;
    private static final int LIMIT_CATALOG = 1200; // the web server reads products for every visitor
    private static final int LIMIT_GENERAL = 120;

    private final Map<String, ConcurrentLinkedDeque<Long>> requestLog = new ConcurrentHashMap<>();
    private final AtomicLong lastCleanupTime = new AtomicLong(System.currentTimeMillis());

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        // Skip OPTIONS preflight
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();
        // Only rate limit API endpoints
        if (!path.startsWith("/api")) {
            filterChain.doFilter(request, response);
            return;
        }

        String clientIp = resolveClientIp(request);
        String category = pathCategory(path, request);
        int maxAllowed = resolveLimit(category);
        String bucketKey = category + ":" + clientIp;

        long now = System.currentTimeMillis();
        maybeCleanup(now);

        ConcurrentLinkedDeque<Long> timestamps = requestLog.computeIfAbsent(bucketKey, k -> new ConcurrentLinkedDeque<>());

        // Evict expired timestamps from the client's deque
        while (!timestamps.isEmpty() && now - timestamps.peekFirst() > WINDOW_MS) {
            timestamps.pollFirst();
        }

        if (timestamps.size() >= maxAllowed) {
            log.warn("[RateLimit] Rate limit exceeded for IP: {} on endpoint: {} (Count: {} / Limit: {})",
                    clientIp, path, timestamps.size(), maxAllowed);
            response.setStatus(429);
            response.setContentType("application/json");
            response.setHeader("Retry-After", "60");
            response.getWriter().write("{\"error\":\"Too many tries. Please wait a minute and try again.\"}");
            return;
        }

        timestamps.addLast(now);
        filterChain.doFilter(request, response);
    }

    private static int resolveLimit(String category) {
        return switch (category) {
            case "admin-signed-out" -> LIMIT_ADMIN_SIGNED_OUT;
            case "admin" -> LIMIT_ADMIN;
            case "contact" -> LIMIT_CONTACT;
            case "checkout", "find" -> LIMIT_CHECKOUT;
            case "catalog", "webhooks" -> LIMIT_CATALOG;
            default -> LIMIT_GENERAL;
        };
    }

    private static String pathCategory(String path, HttpServletRequest request) {
        if (path.startsWith("/api/admin")) return request.getHeader("Authorization") == null ? "admin-signed-out" : "admin";
        if (path.startsWith("/api/contact")) return "contact";
        if (path.equals("/api/checkout")) return "checkout";
        if (path.equals("/api/orders/find")) return "find";
        if (path.startsWith("/api/webhooks")) return "webhooks";
        if (path.startsWith("/api/products") || path.startsWith("/api/pages") || path.equals("/api/shop")) return "catalog";
        return "general";
    }

    private String resolveClientIp(HttpServletRequest request) {
        // Railway's edge overwrites X-Real-IP. X-Forwarded-For can carry caller-supplied values, so it is never trusted.
        String xRealIp = request.getHeader("X-Real-IP");
        if (xRealIp != null && !xRealIp.isBlank()) {
            return xRealIp.trim();
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "127.0.0.1";
    }

    private void maybeCleanup(long now) {
        // Run sweep every 5 minutes if map exceeds safety threshold
        if (now - lastCleanupTime.get() > 300_000L || requestLog.size() > MAX_ENTRIES) {
            lastCleanupTime.set(now);
            Iterator<Map.Entry<String, ConcurrentLinkedDeque<Long>>> iterator = requestLog.entrySet().iterator();
            while (iterator.hasNext()) {
                Map.Entry<String, ConcurrentLinkedDeque<Long>> entry = iterator.next();
                ConcurrentLinkedDeque<Long> dq = entry.getValue();
                while (!dq.isEmpty() && now - dq.peekFirst() > WINDOW_MS) {
                    dq.pollFirst();
                }
                if (dq.isEmpty()) {
                    iterator.remove();
                }
            }
        }
    }
}
