package com.timviecnhanh.job.invitation.controller;

import com.timviecnhanh.job.client.dto.CandidateContactDTO;
import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.security.CurrentUser;
import com.timviecnhanh.job.common.security.SecurityUtils;
import com.timviecnhanh.job.invitation.dto.request.CreateInvitationRequest;
import com.timviecnhanh.job.invitation.dto.response.InvitationResponse;
import com.timviecnhanh.job.invitation.service.JobInvitationService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Bộ điều khiển dành cho Nhà tuyển dụng gửi lời mời kết nối, xem danh sách đã gửi
 * và lấy thông tin liên hệ sau khi ứng viên chấp nhận (UC-04).
 */
@RestController
@PreAuthorize("hasRole('RECRUITER')")
@RequiredArgsConstructor
public class RecruiterInvitationController {

    private final JobInvitationService invitationService;

    @PostMapping("/api/invitations")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<InvitationResponse> sendInvitation(
            @Valid @RequestBody CreateInvitationRequest request,
            HttpServletRequest httpRequest) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        String clientIp = extractClientIp(httpRequest);
        return ApiResponse.ok("Gửi lời mời ứng tuyển thành công",
                invitationService.sendInvitation(user.userId(), request, clientIp));
    }

    @GetMapping("/api/recruiter/invitations")
    public ApiResponse<PageResponse<InvitationResponse>> listSentInvitations(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(invitationService.listSentInvitations(user.userId(), page, size));
    }

    @PatchMapping("/api/invitations/{id}/cancel")
    public ApiResponse<InvitationResponse> cancelInvitation(@PathVariable Long id) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã thu hồi lời mời",
                invitationService.cancelInvitation(id, user.userId()));
    }

    @GetMapping("/api/invitations/{id}/contact")
    public ApiResponse<CandidateContactDTO> getUnlockedContact(@PathVariable Long id) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(invitationService.getUnlockedCandidateContact(id, user.userId()));
    }

    private String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded;
        }
        return request.getRemoteAddr();
    }
}
