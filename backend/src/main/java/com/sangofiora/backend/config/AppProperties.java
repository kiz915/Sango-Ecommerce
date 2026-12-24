package com.sangofiora.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

@Component
@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private Jwt jwt = new Jwt();
    private Cors cors = new Cors();
    private Upload upload = new Upload();
    private Razorpay razorpay = new Razorpay();
    private Frontend frontend = new Frontend();
    private String googleSheetsWebhookUrl;
    private List<String> adminEmails = new ArrayList<>();

    public static class Jwt {
        private String issuer = "https://hyecifzfswwrhsyrrxmw.supabase.co/auth/v1";
        private String audience = "authenticated";
        private String secret = "";
        private String jwksUrl = "";

        public String getIssuer() { return issuer; }
        public void setIssuer(String issuer) { this.issuer = issuer; }
        public String getAudience() { return audience; }
        public void setAudience(String audience) { this.audience = audience; }
        public String getSecret() { return secret; }
        public void setSecret(String secret) { this.secret = secret; }
        public String getJwksUrl() { return jwksUrl; }
        public void setJwksUrl(String jwksUrl) { this.jwksUrl = jwksUrl; }
    }

    public static class Cors {
        private List<String> allowedOrigins = List.of(
                "https://sango-storefront-production.up.railway.app",
                "https://sangofiora.com",
                "https://www.sangofiora.com",
                "http://localhost:8080",
                "http://localhost:3000"
        );

        public List<String> getAllowedOrigins() { return allowedOrigins; }
        public void setAllowedOrigins(List<String> allowedOrigins) { this.allowedOrigins = allowedOrigins; }
    }

    public static class Upload {
        private String dir = "uploads/plants";
        private long maxFileSize = 15 * 1024 * 1024; // 15MB

        public String getDir() { return dir; }
        public void setDir(String dir) { this.dir = dir; }
        public long getMaxFileSize() { return maxFileSize; }
        public void setMaxFileSize(long maxFileSize) { this.maxFileSize = maxFileSize; }
    }

    @lombok.Getter
    @lombok.Setter
    public static class Razorpay {
        private String keyId = "";
        private String keySecret = "";
        private String webhookSecret = "";
        private String baseUrl = "https://api.razorpay.com";
    }

    @lombok.Getter
    @lombok.Setter
    public static class Frontend {
        private String url = "";
    }

    public Razorpay getRazorpay() { return razorpay; }
    public void setRazorpay(Razorpay razorpay) { this.razorpay = razorpay; }

    public Frontend getFrontend() { return frontend; }
    public void setFrontend(Frontend frontend) { this.frontend = frontend; }

    public List<String> adminEmails() {
        return adminEmails != null ? adminEmails : List.of();
    }

    public Jwt getJwt() { return jwt; }
    public void setJwt(Jwt jwt) { this.jwt = jwt; }

    public Cors getCors() { return cors; }
    public void setCors(Cors cors) { this.cors = cors; }

    public Upload getUpload() { return upload; }
    public void setUpload(Upload upload) { this.upload = upload; }

    public String getGoogleSheetsWebhookUrl() { return googleSheetsWebhookUrl; }
    public void setGoogleSheetsWebhookUrl(String googleSheetsWebhookUrl) { this.googleSheetsWebhookUrl = googleSheetsWebhookUrl; }

    public List<String> getAdminEmails() { return adminEmails; }
    public void setAdminEmails(List<String> adminEmails) { this.adminEmails = adminEmails; }

}
