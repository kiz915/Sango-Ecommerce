package com.sangofiora.backend.security;

import com.sangofiora.backend.config.RateLimitingFilter;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

class RateLimitingFilterTest {

    /** Requests that arrive together once crashed the limiter, or could slip past the limit. */
    @Test
    void requestsThatArriveTogetherAreCountedExactly() throws Exception {
        RateLimitingFilter filter = new RateLimitingFilter("");
        List<Callable<Integer>> calls = new ArrayList<>();
        for (int i = 0; i < 2000; i++) {
            calls.add(() -> {
                MockHttpServletResponse response = new MockHttpServletResponse();
                filter.doFilter(new MockHttpServletRequest("GET", "/api/shop"), response, new MockFilterChain());
                return response.getStatus();
            });
        }
        int served = 0;
        try (var pool = Executors.newFixedThreadPool(32)) {
            for (Future<Integer> f : pool.invokeAll(calls)) {
                if (f.get() == 200) served++;
            }
        }
        assertThat(served).isEqualTo(1200);
    }

    @Test
    void aMadeUpVisitorAddressDoesNotEscapeTheLimit() throws Exception {
        RateLimitingFilter filter = new RateLimitingFilter("secret");
        int served = 0;
        for (int i = 0; i < 20; i++) if (contact(filter, "9.9.9." + i, i % 2 == 0 ? null : "wrong", "1.1.1.1") == 200) served++;
        assertThat(served).isEqualTo(5);
    }

    @Test
    void visitorsOfOurWebsiteAreCountedApart() throws Exception {
        RateLimitingFilter filter = new RateLimitingFilter("secret");
        for (int i = 0; i < 20; i++) assertThat(contact(filter, "9.9.9." + i, "secret", "1.1.1.1")).isEqualTo(200);
    }

    private static int contact(RateLimitingFilter filter, String realIp, String key, String edgeIp) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/contact");
        request.addHeader("X-Real-IP", realIp);
        request.addHeader("CF-Connecting-IP", edgeIp);
        if (key != null) request.addHeader("X-Proxy-Key", key);
        MockHttpServletResponse response = new MockHttpServletResponse();
        filter.doFilter(request, response, new MockFilterChain());
        return response.getStatus();
    }
}
