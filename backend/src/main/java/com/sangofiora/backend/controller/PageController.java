package com.sangofiora.backend.controller;

import com.sangofiora.backend.model.SitePage;
import com.sangofiora.backend.repository.SitePageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/pages")
@RequiredArgsConstructor
public class PageController {

    public record Link(String slug, String title) {}

    private final SitePageRepository pages;

    @GetMapping
    public List<Link> list() {
        return pages.findAll(Sort.by("position")).stream().map(p -> new Link(p.getSlug(), p.getTitle())).toList();
    }

    @GetMapping("/{slug}")
    public ResponseEntity<SitePage> one(@PathVariable String slug) {
        return ResponseEntity.of(pages.findById(slug));
    }
}
