package com.timviecnhanh.job.discovery.controller;

import com.timviecnhanh.job.client.dto.CvSummaryDTO;
import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.security.CurrentUser;
import com.timviecnhanh.job.common.security.SecurityUtils;
import com.timviecnhanh.job.discovery.dto.response.CandidateDiscoveryResponse;
import com.timviecnhanh.job.discovery.service.CandidateDiscoveryService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Bộ điều khiển Candidate Discovery dành cho Nhà tuyển dụng đã xác minh pháp nhân (UC-04).
 */
@RestController
@RequestMapping("/api/recruiter/discovery")
@PreAuthorize("hasRole('RECRUITER')")
@RequiredArgsConstructor
public class RecruiterDiscoveryController {

    private final CandidateDiscoveryService discoveryService;

    @GetMapping
    public ApiResponse<CandidateDiscoveryResponse> discoverCandidates(
            @RequestParam(required=false) String keyword,
            @RequestParam(required = false) String position,
            @RequestParam(required = false) String location,
            @RequestParam(required = false) String workType,
            @RequestParam(required = false) String skill,
            @RequestParam(required = false) Long skillId,
            @RequestParam(required = false) String education,
            @RequestParam(required = false) Boolean openToWork,
            @RequestParam(defaultValue = "updatedAt") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            HttpServletRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        String clientIp = extractClientIp(request);
        return ApiResponse.ok(discoveryService.discoverCandidates(
                user.userId(), keyword, position, location, workType, education,
                openToWork, skillId == null ? skill : String.valueOf(skillId),
                sort, page, size, clientIp));
    }

    @GetMapping("/candidates/{candidateId}/cv/{cvId}")
    public ApiResponse<CvSummaryDTO> viewCandidateCv(
            @PathVariable Long candidateId,
            @PathVariable Long cvId,
            HttpServletRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        String clientIp = extractClientIp(request);
        return ApiResponse.ok(discoveryService.viewCandidateCvSummary(user.userId(), candidateId, cvId, clientIp));
    }

    private String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded;
        }
        return request.getRemoteAddr();
    }
}
