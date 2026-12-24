package com.timviecnhanh.job.invitation.service;

import com.timviecnhanh.job.client.dto.CandidateContactDTO;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.invitation.dto.request.CreateInvitationRequest;
import com.timviecnhanh.job.invitation.dto.request.RespondInvitationRequest;
import com.timviecnhanh.job.invitation.dto.response.InvitationResponse;

/**
 * Dịch vụ nghiệp vụ quản lý lời mời kết nối giữa Nhà tuyển dụng và Ứng viên (UC-04).
 */
public interface JobInvitationService {

    /**
     * Nhà tuyển dụng đã xác minh gửi lời mời ứng tuyển tới một ứng viên ẩn danh cho tin {@code PUBLISHED} của mình.
     */
    InvitationResponse sendInvitation(Long recruiterUserId, CreateInvitationRequest request, String clientIp);

    /**
     * Nhà tuyển dụng xem danh sách lời mời đã gửi.
     */
    PageResponse<InvitationResponse> listSentInvitations(Long recruiterUserId, int page, int size);

    /**
     * Ứng viên xem danh sách lời mời nhận được.
     */
    PageResponse<InvitationResponse> listReceivedInvitations(Long candidateUserId, int page, int size);

    InvitationResponse cancelInvitation(Long invitationId, Long recruiterUserId);

    /**
     * Ứng viên phản hồi lời mời ({@code ACCEPTED} hoặc {@code DECLINED}).
     */
    InvitationResponse respondToInvitation(Long invitationId, Long candidateUserId, RespondInvitationRequest request);

    /**
     * Nhà tuyển dụng lấy thông tin liên hệ (Email/SĐT) của ứng viên CHỈ KHI lời mời đã {@code ACCEPTED}.
     */
    CandidateContactDTO getUnlockedCandidateContact(Long invitationId, Long recruiterUserId);

    /**
     * Quét và chuyển sang {@code EXPIRED} các lời mời {@code SENT} đã quá hạn phản hồi (mặc định 14 ngày).
     */
    int expireOverdueInvitations();
}
