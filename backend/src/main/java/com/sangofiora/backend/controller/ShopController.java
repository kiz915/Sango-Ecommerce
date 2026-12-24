package com.sangofiora.backend.controller;

import com.sangofiora.backend.dto.ShopView;
import com.sangofiora.backend.repository.ShopSettingsRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class ShopController {

    private final ShopSettingsRepository settings;

    @GetMapping("/api/shop")
    public ShopView shop() {
        return ShopView.of(settings.current());
    }
}
