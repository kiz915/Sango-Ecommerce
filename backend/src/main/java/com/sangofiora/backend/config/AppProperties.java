package com.sangofiora.backend.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@ConfigurationProperties(prefix = "app")
@Getter
@Setter
public class AppProperties {

    private Jwt jwt = new Jwt();
    private Cors cors = new Cors();
    private Upload upload = new Upload();
    private Storage storage = new Storage();
    private Mail mail = new Mail();
    private Razorpay razorpay = new Razorpay();
    private Frontend frontend = new Frontend();
    private List<String> adminEmails = List.of();
    /** The admin needs a second login step (a code from an authenticator app). */
    private boolean adminRequireMfa = true;

    @Getter
    @Setter
    public static class Jwt {
        private String issuer = "";
        private String audience = "authenticated";
        private String secret = "";
        private String jwksUrl = "";
    }

    @Getter
    @Setter
    public static class Cors {
        private List<String> allowedOrigins = List.of();
    }

    @Getter
    @Setter
    public static class Upload {
        private String dir = "uploads/plants";
    }

    /** Supabase Storage. The service key can do anything in the project, so it stays on this server. */
    @Getter
    @Setter
    public static class Storage {
        private String url = "";
        private String serviceKey = "";
        private String bucket = "products";
    }

    @Getter
    @Setter
    public static class Mail {
        private String apiKey = "";
        private String from = "";
        private String baseUrl = "https://api.resend.com";
    }

    @Getter
    @Setter
    public static class Razorpay {
        private String keyId = "";
        private String keySecret = "";
        private String webhookSecret = "";
        private String baseUrl = "https://api.razorpay.com";
    }

    @Getter
    @Setter
    public static class Frontend {
        private String url = "";
    }
}
