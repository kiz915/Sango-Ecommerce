package com.sangofiora.backend.service;

import com.sangofiora.backend.model.ActivityLog;
import com.sangofiora.backend.repository.ActivityLogRepository;
import com.sangofiora.backend.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class Audit {

    private final ActivityLogRepository log;

    public void record(String action, String detail) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String actor = auth != null && auth.getPrincipal() instanceof UserPrincipal p ? p.getEmail() : "system";
        log.save(ActivityLog.builder().actor(actor).action(action).detail(detail).build());
    }
}
