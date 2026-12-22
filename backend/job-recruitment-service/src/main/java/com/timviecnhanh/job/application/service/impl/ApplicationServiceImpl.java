package com.timviecnhanh.job.application.service.impl;

import com.timviecnhanh.job.application.dto.request.ApplyJobRequest;
import com.timviecnhanh.job.application.dto.request.UpdateApplicationStatusRequest;
import com.timviecnhanh.job.application.dto.response.ApplicationResponse;
import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.client.ExternalServiceGateway;
import com.timviecnhanh.job.application.service.ApplicationService;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.repository.JobRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

/**
 * Cài đặt nghiệp vụ ứng tuyển và xử lý hồ sơ ứng tuyển (FR-06 / Mục 4.3).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ApplicationServiceImpl implements ApplicationService {

    private static final int MAX_PAGE_SIZE = 50;

    private final ApplicationRepository applicationRepository;
    private final JobRepository jobRepository;
    private final ExternalServiceGateway external;

    @Override
    @Transactional
    public ApplicationResponse applyToJob(Long jobId, Long candidateUserId, ApplyJobRequest request) {
        Job job = jobRepository.findWithCompanyById(jobId)
                .orElseThrow(() -> new BusinessException(ErrorCode.JOB_NOT_FOUND));

        // Chỉ chấp nhận ứng tuyển vào tin đang PUBLISHED và chưa quá hạn expiresAt
        Instant now = Instant.now();
        boolean isExpired = job.getExpiresAt() != null && !job.getExpiresAt().isAfter(now);
        if (job.getStatus() != JobStatus.PUBLISHED || isExpired) {
            throw new BusinessException(ErrorCode.JOB_NOT_ACCEPTING_APPLICATIONS);
        }

        // Lớp 1 chống nộp trùng (trả mã lỗi chuẩn 409 sớm trước khi đụng DB constraint)
        if (applicationRepository.existsByJobIdAndCandidateId(jobId, candidateUserId)) {
            throw new BusinessException(ErrorCode.DUPLICATE_APPLICATION);
        }

        if (!external.ownsCv(candidateUserId, request.getCvId())) {
            throw new BusinessException(ErrorCode.FORBIDDEN, "Không thể dùng CV này để ứng tuyển");
        }

        String normalizedCoverLetter = (request.getCoverLetter() == null || request.getCoverLetter().isBlank())
                ? null
                : request.getCoverLetter().trim();

        Application application = Application.builder()
                .job(job)
                .candidateId(candidateUserId)
                .cvId(request.getCvId())
                .coverLetter(normalizedCoverLetter)
                .status(ApplicationStatus.PENDING)
                .build();

        try {
            // Lớp 2 chống race-condition (double-click đồng thời) dựa trên UNIQUE(job_id, candidate_id)
            Application saved = applicationRepository.saveAndFlush(application);
            log.info("Ứng viên userId={} đã nộp hồ sơ applicationId={} vào tin jobId={} (cvId={})",
                    candidateUserId, saved.getId(), jobId, request.getCvId());
            return ApplicationResponse.from(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new BusinessException(ErrorCode.DUPLICATE_APPLICATION);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ApplicationResponse> listMyApplications(Long candidateUserId, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), MAX_PAGE_SIZE));
        Page<Application> result = applicationRepository.findAllByCandidateIdOrderByAppliedAtDesc(candidateUserId, pageable);
        return PageResponse.from(result.map(ApplicationResponse::from));
    }

    @Override
    @Transactional
    public ApplicationResponse withdrawApplication(Long applicationId, Long candidateUserId) {
        Application application = applicationRepository.findForUpdateById(applicationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.APPLICATION_NOT_FOUND));

        // Chống IDOR: chỉ chính ứng viên đã nộp đơn mới được phép rút đơn
        if (!application.getCandidateId().equals(candidateUserId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Bạn không có quyền rút đơn ứng tuyển của người dùng khác");
        }

        application.transitionTo(ApplicationStatus.WITHDRAWN);
        Application saved = applicationRepository.save(application);
        log.info("Ứng viên userId={} đã rút đơn applicationId={}", candidateUserId, applicationId);
        return ApplicationResponse.from(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ApplicationResponse> listJobApplicationsForRecruiter(Long jobId, Long recruiterUserId, int page, int size) {
        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new BusinessException(ErrorCode.JOB_NOT_FOUND));

        // Chống IDOR: chỉ nhà tuyển dụng đăng tin mới được xem hồ sơ ứng tuyển vào tin đó
        if (!job.getPostedBy().equals(recruiterUserId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Bạn không có quyền xem danh sách ứng tuyển của tin tuyển dụng này");
        }

        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), MAX_PAGE_SIZE));
        Page<Application> result = applicationRepository.findAllByJobIdOrderByAppliedAtDesc(jobId, pageable);
        return PageResponse.from(result.map(ApplicationResponse::forRecruiter));
    }

    @Override
    @Transactional
    public ApplicationResponse updateApplicationStatusByRecruiter(
            Long applicationId, Long recruiterUserId, UpdateApplicationStatusRequest request) {
        Application application = applicationRepository.findForUpdateById(applicationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.APPLICATION_NOT_FOUND));

        // Chống IDOR: chỉ chủ tin tuyển dụng mới được cập nhật trạng thái xử lý đơn
        if (!application.getJob().getPostedBy().equals(recruiterUserId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Bạn không có quyền cập nhật trạng thái đơn ứng tuyển của tin tuyển dụng này");
        }

        // Nhà tuyển dụng không được phép đặt WITHDRAWN (chỉ ứng viên mới được rút đơn)
        if (request.getStatus() == ApplicationStatus.WITHDRAWN) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Nhà tuyển dụng không thể chuyển đơn sang trạng thái WITHDRAWN");
        }

        application.transitionTo(request.getStatus());
        Application saved = applicationRepository.save(application);
        log.info("Nhà tuyển dụng userId={} cập nhật đơn applicationId={} -> {}",
                recruiterUserId, applicationId, request.getStatus());
        return ApplicationResponse.from(saved);
    }
}
