package com.sangofiora.backend.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.security.MessageDigest;
import java.util.ArrayDeque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

import static java.nio.charset.StandardCharsets.UTF_8;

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

    private final String proxyKey;

    public RateLimitingFilter(@Value("${app.proxy-key:}") String proxyKey) {
        this.proxyKey = proxyKey;
    }

    private final Map<String, ArrayDeque<Long>> requestLog = new ConcurrentHashMap<>();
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

        // The map runs this for one request per client at a time, so requests that arrive together cannot disturb each other
        boolean[] allowed = {false};
        requestLog.compute(bucketKey, (k, known) -> {
            ArrayDeque<Long> timestamps = known == null ? new ArrayDeque<>() : known;
            dropExpired(timestamps, now);
            if (timestamps.size() < maxAllowed) {
                timestamps.addLast(now);
                allowed[0] = true;
            }
            return timestamps;
        });

        if (!allowed[0]) {
            log.warn("[RateLimit] Rate limit exceeded for IP: {} on endpoint: {} (Limit: {})", clientIp, path, maxAllowed);
            response.setStatus(429);
            response.setContentType("application/json");
            response.setHeader("Retry-After", "60");
            response.getWriter().write("{\"error\":\"Too many tries. Please wait a minute and try again.\"}");
            return;
        }

        filterChain.doFilter(request, response);
    }

    private static void dropExpired(ArrayDeque<Long> timestamps, long now) {
        while (!timestamps.isEmpty() && now - timestamps.peekFirst() > WINDOW_MS) {
            timestamps.pollFirst();
        }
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
        // X-Forwarded-For can carry caller-supplied values, so it is never trusted.
        // With PROXY_KEY set, X-Real-IP counts only when our own website sent it. Other callers came through the
        // hosting's edge, which puts their address in CF-Connecting-IP and refuses a request that brings its own.
        String sentKey = request.getHeader("X-Proxy-Key");
        boolean believed = proxyKey.isBlank() || sentKey != null && MessageDigest.isEqual(sentKey.getBytes(UTF_8), proxyKey.getBytes(UTF_8));
        String xRealIp = request.getHeader(believed ? "X-Real-IP" : "CF-Connecting-IP");
        if (xRealIp != null && !xRealIp.isBlank()) {
            return xRealIp.trim();
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "127.0.0.1";
    }

    private void maybeCleanup(long now) {
        // Run sweep every 5 minutes if map exceeds safety threshold
        if (now - lastCleanupTime.get() > 300_000L || requestLog.size() > MAX_ENTRIES) {
            lastCleanupTime.set(now);
            for (String key : requestLog.keySet()) {
                requestLog.computeIfPresent(key, (k, timestamps) -> {
                    dropExpired(timestamps, now);
                    return timestamps.isEmpty() ? null : timestamps;
                });
            }
        }
    }
}
