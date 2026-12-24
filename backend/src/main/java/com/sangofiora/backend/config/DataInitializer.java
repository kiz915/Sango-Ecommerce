package com.sangofiora.backend.config;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sangofiora.backend.model.*;
import com.sangofiora.backend.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

/** Fills the throwaway in-memory database with demo data. The real shop's data is never written here. */
@Component
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final ProductRepository products;
    private final CouponRepository coupons;
    private final ProductImageRepository images;
    private final ShopSettingsRepository shopSettings;
    private final SitePageRepository pages;
    private final AppProperties properties;

    @Value("${spring.datasource.url:}")
    private String databaseUrl;

    @Override
    public void run(String... args) throws IOException {
        if (!databaseUrl.startsWith("jdbc:h2:") || products.count() > 0) return;

        ShopSettings shop = shopSettings.current();
        shop.setName("Sango Fiora");
        shop.setPhone("+91 90000 00000");
        shop.setEmail("shop@example.com");
        shop.setAddress("Demo address, Salem, Tamil Nadu");
        shopSettings.save(shop);

        coupons.saveAll(List.of(
                Coupon.builder().code("WELCOME10").percent(10).label("10% off your first order").minSubtotal(0).isActive(true)
                        .firstTimeOnly(true).timesUsed(0).build(),
                Coupon.builder().code("BULK20").percent(20).label("20% off big orders").minSubtotal(5000).isActive(true).timesUsed(0).build()));

        String[] titles = {"About", "Delivery", "Returns", "Privacy", "Terms"};
        for (int i = 0; i < titles.length; i++) {
            pages.save(SitePage.builder().slug(titles[i].toLowerCase()).title(titles[i]).position(i)
                    .body("## Demo text\n\nEdit this page in the admin. It accepts **bold**, lists and [links](/shop).").build());
        }

        Path demo = Path.of("uploads/demo/products.json");
        if (!Files.exists(demo)) return;
        for (JsonNode n : new ObjectMapper().readTree(demo.toFile()).path("products")) addProduct(n);
        log.info("Added {} demo products", products.count());
    }

    private void addProduct(JsonNode n) {
        String slug = n.path("slug").asText();
        int price = n.path("price").asInt();
        int stock = 2 + Math.floorMod(slug.hashCode(), 20);
        Product p = products.save(Product.builder().slug(slug).name(n.path("name").asText()).variant(n.path("variant").asText(""))
                .category(n.path("category").asText()).size(n.path("size").asText()).potIncluded(n.path("potIncluded").asBoolean(true))
                .price(price).mrp(price).discount(0).image("").description("").stock(stock).isActive(true).isSoldOut(false).build());
        // slug__1.webp is the cut-out, slug__2.webp the second photo
        for (int k = 1; k <= 2; k++) {
            String file = slug + "__" + k + ".webp";
            if (!Files.exists(Path.of(properties.getUpload().getDir(), file))) continue;
            String url = "/uploads/plants/" + file;
            images.save(ProductImage.builder().productId(p.getId()).url(url).altText(p.getName()).kind("IMAGE")
                    .position(k - 1).cutout(k == 1).build());
            if (p.getImage().isEmpty()) {
                p.setImage(url);
                products.save(p);
            }
        }
    }
}
