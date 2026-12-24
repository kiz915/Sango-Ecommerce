package com.sangofiora.backend.repository;

import com.sangofiora.backend.model.SitePage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.*;

public interface SitePageRepository extends JpaRepository<SitePage, String> {
    List<SitePage> findAllByOrderByPosition();
}
