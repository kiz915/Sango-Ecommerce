package com.sangofiora.backend.repository;

import com.sangofiora.backend.model.EmailMessage;
import java.time.OffsetDateTime;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.*;

public interface EmailMessageRepository extends JpaRepository<EmailMessage, UUID> {
    boolean existsByDedupeKey(String dedupeKey);

    List<EmailMessage> findTop20BySentAtIsNullAndAttemptsLessThanAndNextAttemptAtBeforeOrderByCreatedAt(int attempts, OffsetDateTime now);
}
