package com.sangofiora.backend.repository;

import com.sangofiora.backend.model.ShopSettings;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ShopSettingsRepository extends JpaRepository<ShopSettings, Integer> {
    default ShopSettings current() {
        return findById(ShopSettings.ID).orElseGet(ShopSettings::new);
    }
}
