package com.timviecnhanh.job.invitation.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.security.CurrentUser;
import com.timviecnhanh.job.common.security.SecurityUtils;
import com.timviecnhanh.job.invitation.dto.request.RespondInvitationRequest;
import com.timviecnhanh.job.invitation.dto.response.InvitationResponse;
import com.timviecnhanh.job.invitation.service.JobInvitationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Bộ điều khiển dành cho Ứng viên xem lời mời kết nối nhận được và phản hồi đồng ý/từ chối (UC-04).
 */
@RestController
@PreAuthorize("hasRole('CANDIDATE')")
@RequiredArgsConstructor
public class CandidateInvitationController {

    private final JobInvitationService invitationService;

    @GetMapping("/api/candidates/me/invitations")
    public ApiResponse<PageResponse<InvitationResponse>> listMyInvitations(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(invitationService.listReceivedInvitations(user.userId(), page, size));
    }

    @PatchMapping("/api/invitations/{id}/respond")
    public ApiResponse<InvitationResponse> respondToInvitation(
            @PathVariable Long id,
            @Valid @RequestBody RespondInvitationRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã cập nhật phản hồi lời mời",
                invitationService.respondToInvitation(id, user.userId(), request));
    }
}
