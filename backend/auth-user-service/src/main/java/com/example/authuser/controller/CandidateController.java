package com.example.authuser.controller;

import com.example.authuser.dto.CandidateProfileResponse;
import com.example.authuser.dto.ConsentRequest;
import com.example.authuser.dto.ConsentResponse;
import com.example.authuser.dto.UpdateCandidateProfileRequest;
import com.example.authuser.service.CandidateService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/candidates/me")
@PreAuthorize("hasRole('CANDIDATE')")
@RequiredArgsConstructor
public class CandidateController {

    private final CandidateService candidateService;

    @GetMapping
    public CandidateProfileResponse profile(@AuthenticationPrincipal Long userId) {
        return candidateService.getProfile(userId);
    }

    @PutMapping
    public CandidateProfileResponse updateProfile(@AuthenticationPrincipal Long userId,
                                                  @Valid @RequestBody UpdateCandidateProfileRequest req) {
        return candidateService.updateProfile(userId, req);
    }

    @PatchMapping("/consents")
    public ConsentResponse updateConsents(@AuthenticationPrincipal Long userId,
                                          @RequestBody ConsentRequest req) {
        return candidateService.updateConsents(userId, req);
    }
}
