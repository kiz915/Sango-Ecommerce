package com.sangofiora.backend.config;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Path;

/** Serves photos from the local folder. In production they come from Supabase Storage instead. */
@Configuration
@RequiredArgsConstructor
public class StaticResourceConfig implements WebMvcConfigurer {

    private final AppProperties properties;

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        String dir = Path.of(properties.getUpload().getDir()).toAbsolutePath().toUri().toString();
        registry.addResourceHandler("/uploads/plants/**").addResourceLocations(dir.endsWith("/") ? dir : dir + "/");
    }
}
