package com.sangofiora.backend.security;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class WebSecurityRoutesTest {

    @LocalServerPort
    private int port;

    private final HttpClient http = HttpClient.newHttpClient();

    private HttpResponse<String> get(String path) throws Exception {
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create("http://localhost:" + port + path))
                .GET()
                .build();
        return http.send(req, HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> postJson(String path, String json) throws Exception {
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create("http://localhost:" + port + path))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json))
                .build();
        return http.send(req, HttpResponse.BodyHandlers.ofString());
    }

    @Test
    @DisplayName("Public reads work without signing in")
    void publicReads() throws Exception {
        for (String path : new String[]{"/api/health", "/api/shop", "/api/products", "/api/pages", "/api/pages/about", "/actuator/health"}) {
            assertEquals(200, get(path).statusCode(), path);
        }
    }

    @Test
    @DisplayName("Everything else is closed")
    void closedByDefault() throws Exception {
        for (String path : new String[]{"/api/admin/orders", "/api/admin/me", "/api/customer/profile", "/actuator/prometheus", "/actuator/env",
                "/h2-console/", "/", "/uploads/demo/products.json"}) {
            assertNotEquals(200, get(path).statusCode(), path);
        }
        for (String path : new String[]{"/api/admin/products", "/api/cart/sync", "/api/cart/validate", "/api/products", "/api/pages/about"}) {
            assertEquals(401, postJson(path, "{}").statusCode(), path);
        }
    }

    @Test
    @DisplayName("Removed order and payment endpoints must not be reachable")
    void legacyOrderAndPaymentRoutesClosed() throws Exception {
        for (String path : new String[]{"/api/orders", "/api/payments/intent", "/api/payments/stripe/create-intent",
                "/api/payments/stripe/confirm", "/api/payments/verify", "/api/payments/webhook"}) {
            assertEquals(401, postJson(path, "{}").statusCode(), path);
        }
    }

    @Test
    @DisplayName("Contact form rejects invalid input")
    void contactFormIsValidated() throws Exception {
        assertEquals(400, postJson("/api/contact", "{\"name\":\"\",\"email\":\"nope\",\"message\":\"\"}").statusCode());
    }

    @Test
    @DisplayName("Changing X-Forwarded-For does not bypass the rate limit")
    void forwardedForCannotBypassRateLimit() throws Exception {
        int last = 0;
        for (int i = 0; i < 16; i++) {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create("http://localhost:" + port + "/api/admin/none"))
                    .header("X-Real-IP", "10.9.9.9")
                    .header("X-Forwarded-For", "10.0.0." + i)
                    .GET().build();
            last = http.send(req, HttpResponse.BodyHandlers.ofString()).statusCode();
        }
        assertEquals(429, last);
    }
}
