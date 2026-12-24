package com.sangofiora.backend.service;

import com.sangofiora.backend.config.AppProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.UUID;

/** Keeps product photos and videos in Supabase Storage, or in a local folder when running on one computer. */
@Component
@RequiredArgsConstructor
public class MediaStore {

    public record Stored(String url, String kind) {}

    private record Type(String extension, String mime, String kind, int maxMb) {}

    private final AppProperties properties;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    @Value("${spring.datasource.url:}")
    private String databaseUrl;

    public Stored save(byte[] file) {
        Type type = detect(file);
        if (type == null) throw new IllegalArgumentException("Use a JPG, PNG, WebP or AVIF photo, or an MP4 or WebM video.");
        if (file.length > type.maxMb * 1024 * 1024) {
            throw new IllegalArgumentException("This file is too big. The limit is " + type.maxMb + " MB.");
        }
        // The name is always ours: a visitor-chosen name could overwrite another file or leave the folder
        String name = UUID.randomUUID() + "." + type.extension;
        AppProperties.Storage storage = properties.getStorage();
        if (!storage.getUrl().isBlank() && !storage.getServiceKey().isBlank()) return new Stored(upload(storage, name, type, file), type.kind);
        if (!databaseUrl.startsWith("jdbc:h2:")) {
            throw new IllegalStateException("Photo storage is not set up. Add SUPABASE_URL and SUPABASE_SERVICE_KEY to the server settings.");
        }
        try {
            Path dir = Path.of(properties.getUpload().getDir());
            Files.createDirectories(dir);
            Files.write(dir.resolve(name), file);
            return new Stored("/uploads/plants/" + name, type.kind);
        } catch (IOException e) {
            throw new IllegalStateException("The file could not be saved.", e);
        }
    }

    private String upload(AppProperties.Storage storage, String name, Type type, byte[] file) {
        String base = storage.getUrl().replaceAll("/+$", "") + "/storage/v1/object/";
        HttpRequest request = HttpRequest.newBuilder(URI.create(base + storage.getBucket() + "/" + name))
                .timeout(Duration.ofSeconds(90))
                .header("Authorization", "Bearer " + storage.getServiceKey())
                .header("apikey", storage.getServiceKey())
                .header("Content-Type", type.mime)
                .header("Cache-Control", "max-age=31536000")
                .POST(HttpRequest.BodyPublishers.ofByteArray(file))
                .build();
        try {
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() / 100 != 2) {
                throw new IllegalStateException("Photo storage refused the file (" + response.statusCode() + "): " + response.body());
            }
            return base + "public/" + storage.getBucket() + "/" + name;
        } catch (IOException e) {
            throw new IllegalStateException("Photo storage could not be reached. Try again.", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("The upload was interrupted.", e);
        }
    }

    /** Reads the file itself: names and declared types can lie. SVG is refused because it can carry scripts. */
    private static Type detect(byte[] f) {
        if (f.length < 12) return null;
        if ((f[0] & 0xFF) == 0xFF && (f[1] & 0xFF) == 0xD8 && (f[2] & 0xFF) == 0xFF) return new Type("jpg", "image/jpeg", "IMAGE", 15);
        if ((f[0] & 0xFF) == 0x89 && ascii(f, 1, "PNG")) return new Type("png", "image/png", "IMAGE", 15);
        if (ascii(f, 0, "RIFF") && ascii(f, 8, "WEBP")) return new Type("webp", "image/webp", "IMAGE", 15);
        if (ascii(f, 4, "ftypavif")) return new Type("avif", "image/avif", "IMAGE", 15);
        if (ascii(f, 4, "ftyp") && !ascii(f, 8, "qt") && !ascii(f, 8, "hei") && !ascii(f, 8, "mif")) return new Type("mp4", "video/mp4", "VIDEO", 50);
        if ((f[0] & 0xFF) == 0x1A && (f[1] & 0xFF) == 0x45 && (f[2] & 0xFF) == 0xDF && (f[3] & 0xFF) == 0xA3) return new Type("webm", "video/webm", "VIDEO", 50);
        return null;
    }

    private static boolean ascii(byte[] f, int at, String text) {
        byte[] t = text.getBytes(StandardCharsets.US_ASCII);
        if (f.length < at + t.length) return false;
        for (int i = 0; i < t.length; i++) if (f[at + i] != t[i]) return false;
        return true;
    }
}
