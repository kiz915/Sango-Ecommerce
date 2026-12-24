package com.sangofiora.backend.security;

import com.sangofiora.backend.config.AppProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class SecurityHardeningTest {

    @Autowired
    private AppProperties appProperties;

    @Autowired
    private SupabaseJwtValidator jwtValidator;

    private static final String TEST_SECRET = "0123456789abcdef0123456789abcdef"; // 32-byte secret

    @BeforeEach
    void setUp() {
        appProperties.getJwt().setSecret(TEST_SECRET);
        appProperties.setAdminEmails(List.of("admin@sangofiora.com"));
    }

    @Test
    @DisplayName("P0-1: Unsigned or forged admin token must be rejected by JWT validator")
    void testForgedTokenRejected() {
        // Plain forged text
        assertNull(jwtValidator.validateToken("admin:superadmin_token"));
        // Random fake JWT structure
        assertNull(jwtValidator.validateToken("eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.tampered_signature"));
    }
}
