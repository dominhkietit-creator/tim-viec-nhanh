package com.timviecnhanh.job.invitation.service.impl;

import com.timviecnhanh.job.client.ExternalServiceGateway;
import com.timviecnhanh.job.client.dto.CandidateContactDTO;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.discovery.entity.CandidateAccessLog;
import com.timviecnhanh.job.discovery.enums.AccessActionType;
import com.timviecnhanh.job.discovery.repository.CandidateAccessLogRepository;
import com.timviecnhanh.job.invitation.dto.request.CreateInvitationRequest;
import com.timviecnhanh.job.invitation.dto.request.RespondInvitationRequest;
import com.timviecnhanh.job.invitation.dto.response.InvitationResponse;
import com.timviecnhanh.job.invitation.entity.JobInvitation;
import com.timviecnhanh.job.invitation.enums.InvitationStatus;
import com.timviecnhanh.job.invitation.repository.JobInvitationRepository;
import com.timviecnhanh.job.invitation.service.JobInvitationService;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.repository.JobRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import com.timviecnhanh.job.notification.service.NotificationService;
import com.timviecnhanh.job.notification.enums.NotificationType;

/**
 * Cài đặt nghiệp vụ lời mời kết nối (UC-04), mở khóa liên hệ có điều kiện và quét hết hạn tự động.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class JobInvitationServiceImpl implements JobInvitationService {

    private static final int MAX_PAGE_SIZE = 50;

    private final JobInvitationRepository invitationRepository;
    private final CompanyRepository companyRepository;
    private final JobRepository jobRepository;
    private final CandidateAccessLogRepository accessLogRepository;
    private final ExternalServiceGateway externalServiceGateway;
    private final NotificationService notificationService;

    @Value("${app.invitation.expire-after-days:14}")
    private int expireAfterDays = 14;

    @Override
    @Transactional
    public InvitationResponse sendInvitation(Long recruiterUserId, CreateInvitationRequest request, String clientIp) {
        // 1. Chỉ doanh nghiệp đã xác minh pháp nhân mới được gửi lời mời
        Company company = companyRepository.findByOwnerUserId(recruiterUserId)
                .orElseThrow(() -> new BusinessException(ErrorCode.COMPANY_NOT_VERIFIED));
        if (!company.isVerified()) {
            throw new BusinessException(ErrorCode.COMPANY_NOT_VERIFIED);
        }

        // 2. Tin tuyển dụng phải thuộc chính nhà tuyển dụng và đang PUBLISHED còn hạn
        Job job = jobRepository.findWithCompanyById(request.getJobId())
                .orElseThrow(() -> new BusinessException(ErrorCode.JOB_NOT_FOUND));
        if (!job.getPostedBy().equals(recruiterUserId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Bạn chỉ có thể gửi lời mời cho tin tuyển dụng do chính mình đăng");
        }
        Instant now = Instant.now();
        boolean isExpired = job.getExpiresAt() != null && !job.getExpiresAt().isAfter(now);
        if (job.getStatus() != JobStatus.PUBLISHED || isExpired) {
            throw new BusinessException(ErrorCode.JOB_NOT_ACCEPTING_APPLICATIONS,
                    "Tin tuyển dụng phải đang công khai và còn hạn mới có thể gửi lời mời");
        }

        // 3. Chống gửi lời mời trùng 2 lớp (UNIQUE(job_id, candidate_id))
        if (invitationRepository.existsByJobIdAndCandidateId(request.getJobId(), request.getCandidateId())) {
            throw new BusinessException(ErrorCode.DUPLICATE_INVITATION);
        }

        String normalizedMessage = (request.getMessage() == null || request.getMessage().isBlank())
                ? null
                : request.getMessage().trim();

        JobInvitation invitation = JobInvitation.builder()
                .job(job)
                .recruiterId(recruiterUserId)
                .candidateId(request.getCandidateId())
                .message(normalizedMessage)
                .status(InvitationStatus.SENT)
                .build();

        JobInvitation saved;
        try {
            saved = invitationRepository.saveAndFlush(invitation);
        } catch (DataIntegrityViolationException ex) {
            throw new BusinessException(ErrorCode.DUPLICATE_INVITATION);
        }

        // 4. Ghi nhận nhật ký kiểm toán hành động SEND_INVITATION
        accessLogRepository.save(CandidateAccessLog.builder()
                .recruiterId(recruiterUserId)
                .candidateId(request.getCandidateId())
                .actionType(AccessActionType.SEND_INVITATION)
                .ipAddress(sanitizeIp(clientIp))
                .build());
        notificationService.create(request.getCandidateId(),NotificationType.INVITATION_RECEIVED,
                "Bạn nhận được lời mời ứng tuyển",
                "Bạn có lời mời mới cho vị trí "+job.getTitle()+".",
                "INVITATION",saved.getId(),"invitation:"+saved.getId()+":received");

        log.info("Recruiter userId={} gửi lời mời invitationId={} tới candidateId={} cho jobId={}",
                recruiterUserId, saved.getId(), request.getCandidateId(), request.getJobId());
        return InvitationResponse.from(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<InvitationResponse> listSentInvitations(Long recruiterUserId, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), MAX_PAGE_SIZE));
        Page<JobInvitation> result = invitationRepository.findAllByRecruiterIdOrderByCreatedAtDesc(recruiterUserId, pageable);
        return PageResponse.from(result.map(InvitationResponse::from));
    }

    @Override
    @Transactional
    public InvitationResponse cancelInvitation(Long invitationId, Long recruiterUserId) {
        JobInvitation invitation=invitationRepository.findForUpdateById(invitationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.INVITATION_NOT_FOUND));
        if(!invitation.getRecruiterId().equals(recruiterUserId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Bạn không có quyền thu hồi lời mời của nhà tuyển dụng khác");
        }
        if(invitation.getStatus()!=InvitationStatus.SENT) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ thu hồi được lời mời đang chờ phản hồi");
        }
        invitation.transitionTo(InvitationStatus.CANCELLED);
        JobInvitation saved=invitationRepository.save(invitation);
        notificationService.create(invitation.getCandidateId(),NotificationType.INVITATION_CANCELLED,
                "Lời mời ứng tuyển đã bị thu hồi",
                "Lời mời cho vị trí "+invitation.getJob().getTitle()+" đã bị thu hồi.",
                "INVITATION",invitation.getId(),"invitation:"+invitation.getId()+":cancelled");
        log.info("Recruiter userId={} thu hồi invitationId={}",recruiterUserId,invitationId);
        return InvitationResponse.from(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<InvitationResponse> listReceivedInvitations(Long candidateUserId, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), MAX_PAGE_SIZE));
        Page<JobInvitation> result = invitationRepository.findAllByCandidateIdOrderByCreatedAtDesc(candidateUserId, pageable);
        return PageResponse.from(result.map(InvitationResponse::from));
    }

    @Override
    @Transactional
    public InvitationResponse respondToInvitation(
            Long invitationId, Long candidateUserId, RespondInvitationRequest request) {
        JobInvitation invitation = invitationRepository.findForUpdateById(invitationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.INVITATION_NOT_FOUND));

        // Chống IDOR: chỉ đúng ứng viên nhận lời mời mới được phản hồi
        if (!invitation.getCandidateId().equals(candidateUserId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Bạn không có quyền phản hồi lời mời của ứng viên khác");
        }

        Instant cutoff = Instant.now().minus(expireAfterDays, ChronoUnit.DAYS);
        if (invitation.getCreatedAt() == null || !invitation.getCreatedAt().isAfter(cutoff)) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION, "Lời mời đã hết hạn phản hồi");
        }
        InvitationStatus target = request.getStatus();
        if (target != InvitationStatus.ACCEPTED && target != InvitationStatus.DECLINED) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Ứng viên chỉ có thể chọn ACCEPTED hoặc DECLINED");
        }

        invitation.transitionTo(target);
        JobInvitation saved = invitationRepository.save(invitation);
        notificationService.create(invitation.getRecruiterId(),
                target==InvitationStatus.ACCEPTED?NotificationType.INVITATION_RESPONDED:NotificationType.INVITATION_RESPONDED,
                "Ứng viên đã phản hồi lời mời",
                "Ứng viên đã "+(target==InvitationStatus.ACCEPTED?"chấp nhận":"từ chối")+" lời mời.",
                "INVITATION",invitation.getId(),"invitation:"+invitation.getId()+":responded:"+target.name());
        log.info("Ứng viên candidateId={} phản hồi invitationId={} -> {}",
                candidateUserId, invitationId, target);
        return InvitationResponse.from(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public CandidateContactDTO getUnlockedCandidateContact(Long invitationId, Long recruiterUserId) {
        JobInvitation invitation = invitationRepository.findWithJobById(invitationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.INVITATION_NOT_FOUND));

        // Chống IDOR: chỉ chính nhà tuyển dụng gửi lời mời mới được gọi mở khóa
        if (!invitation.getRecruiterId().equals(recruiterUserId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Bạn không có quyền truy cập thông tin liên hệ của lời mời này");
        }

        // Quy tắc bảo vệ PII cốt lõi (UC-04): chỉ mở khóa khi ứng viên đã ACCEPTED
        if (invitation.getStatus() != InvitationStatus.ACCEPTED) {
            throw new BusinessException(ErrorCode.CONTACT_NOT_SHARED);
        }

        log.info("Recruiter userId={} truy xuất thông tin liên hệ đã mở khóa qua invitationId={}",
                recruiterUserId, invitationId);
        return externalServiceGateway.getCandidateContact(invitation.getCandidateId());
    }

    @Override
    @Transactional
    public int expireOverdueInvitations() {
        Instant cutoff = Instant.now().minus(expireAfterDays, ChronoUnit.DAYS);
        int updated = invitationRepository.markExpiredInvitations(
                InvitationStatus.SENT, InvitationStatus.EXPIRED, cutoff);
        if (updated > 0) {
            log.info("Đã tự động chuyển {} lời mời quá hạn (> {} ngày) sang EXPIRED", updated, expireAfterDays);
        }
        return updated;
    }

    private String sanitizeIp(String rawIp) {
        if (rawIp == null || rawIp.isBlank()) {
            return null;
        }
        String firstIp = rawIp.split(",")[0].trim();
        return firstIp.length() > 45 ? firstIp.substring(0, 45) : firstIp;
    }
}
