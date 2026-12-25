package com.sangofiora.backend.config;

import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import java.io.IOException;

/** Everything is closed unless it is listed here. */
@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthFilter jwtAuthFilter;

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        return http
                // Browsers reach this server through the website's own address, so it never invites other sites with CORS
                // headers. The browser then refuses to show them any answer.
                .cors(cors -> cors.disable())
                // No cookies are used for login, so there is nothing for another site to misuse
                .csrf(csrf -> csrf.disable())
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .headers(h -> h.frameOptions(f -> f.deny()))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((req, res, e) -> reply(res, 401, "Please sign in."))
                        .accessDeniedHandler((req, res, e) -> reply(res, 403, "This account cannot open the admin.")))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/api/admin/**", "/actuator/metrics/**", "/actuator/prometheus").hasRole("ADMIN")
                        .requestMatchers("/error", "/actuator/health/**", "/actuator/info").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/health", "/api/products/**", "/api/shop", "/api/pages/**",
                                "/uploads/**").permitAll()
                        // Guest checkout. Orders are read by random UUID; payments and the webhook are checked by signature.
                        .requestMatchers(HttpMethod.GET, "/api/orders/{id}").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/contact", "/api/checkout", "/api/checkout/quote", "/api/orders/find",
                                "/api/orders/{id}/payment", "/api/orders/{id}/reviews", "/api/webhooks/razorpay").permitAll()
                        .anyRequest().denyAll())
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    private static void reply(HttpServletResponse response, int status, String message) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.getWriter().write("{\"error\":\"" + message + "\"}");
    }
}
