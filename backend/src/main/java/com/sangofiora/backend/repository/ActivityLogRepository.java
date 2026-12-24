package com.sangofiora.backend.repository;

import com.sangofiora.backend.model.ActivityLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.*;

public interface ActivityLogRepository extends JpaRepository<ActivityLog, UUID> {
    List<ActivityLog> findTop200ByOrderByCreatedAtDesc();
}
