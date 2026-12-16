package com.example.authuser.controller;

import com.example.authuser.dto.AnonymousCandidateDTO;
import com.example.authuser.dto.CandidateContactDTO;
import com.example.authuser.dto.CandidateRefDTO;
import com.example.authuser.service.CandidateService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Chỉ service khác gọi (Feign). API Gateway KHÔNG route /internal/**. */
@RestController
@RequestMapping("/internal/candidates")
@RequiredArgsConstructor
public class InternalCandidateController {

    private final CandidateService candidateService;

    @GetMapping("/discoverable")
    public List<AnonymousCandidateDTO> discoverable() {
        return candidateService.discoverable();
    }

    /** Đổi userId (từ header X-User-Id) sang candidateId mà job-recruitment-service lưu. */
    @GetMapping("/by-user/{userId}")
    public CandidateRefDTO byUser(@PathVariable Long userId) {
        return candidateService.findByUser(userId);
    }

    @GetMapping("/{id}/contact")
    public CandidateContactDTO contact(@PathVariable Long id) {
        return candidateService.contact(id);
    }
}
