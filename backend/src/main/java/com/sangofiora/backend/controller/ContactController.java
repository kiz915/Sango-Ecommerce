package com.sangofiora.backend.controller;

import com.sangofiora.backend.model.Enquiry;
import com.sangofiora.backend.repository.EnquiryRepository;
import com.sangofiora.backend.service.EmailService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class ContactController {

    public record Message(
            @NotBlank(message = "Enter your name") @Size(max = 120) String name,
            @NotBlank(message = "Enter your email") @Email(message = "Check this email address") @Size(max = 200) String email,
            @Size(max = 30) String phone,
            @NotBlank(message = "Write your message") @Size(max = 4000, message = "Keep it under 4000 letters") String message) {}

    private final EnquiryRepository enquiries;
    private final EmailService emails;

    @PostMapping("/api/contact")
    @ResponseStatus(HttpStatus.CREATED)
    public void send(@Valid @RequestBody Message m) {
        emails.enquiry(enquiries.save(Enquiry.builder().name(m.name().trim()).email(m.email().trim()).phone(m.phone() == null || m.phone().isBlank() ? null : m.phone().trim())
                .subject("Website message").message(m.message().trim()).build()));
    }
}
