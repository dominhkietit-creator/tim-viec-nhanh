package com.timviecnhanh.job.application.service.impl;

import com.timviecnhanh.job.application.dto.request.ApplyJobRequest;
import com.timviecnhanh.job.application.dto.request.BulkUpdateApplicationsRequest;
import com.timviecnhanh.job.application.dto.request.UpdateApplicationAtsRequest;
import com.timviecnhanh.job.application.dto.request.UpdateApplicationStatusRequest;
import com.timviecnhanh.job.application.dto.response.ApplicationDetailResponse;
import com.timviecnhanh.job.application.dto.response.ApplicationResponse;
import com.timviecnhanh.job.application.dto.response.BulkUpdateApplicationsResponse;
import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.application.service.ApplicationService;
import com.timviecnhanh.job.client.ExternalServiceGateway;
import com.timviecnhanh.job.client.dto.CandidateContactDTO;
import com.timviecnhanh.job.client.dto.CvSummaryDTO;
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
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;

/**
 * Cài đặt nghiệp vụ ứng tuyển và xử lý hồ sơ ATS cho Nhà tuyển dụng (FR-06 / Mục 4.3).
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

        Instant now = Instant.now();
        boolean isExpired = job.getExpiresAt() != null && !job.getExpiresAt().isAfter(now);
        if (job.getStatus() != JobStatus.PUBLISHED || isExpired) {
            throw new BusinessException(ErrorCode.JOB_NOT_ACCEPTING_APPLICATIONS);
        }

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
                .shortlisted(Boolean.FALSE)
                .build();
        application.appendHistory("APPLIED", null, ApplicationStatus.PENDING, "Ứng viên nộp hồ sơ", candidateUserId);

        try {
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

        if (!application.getCandidateId().equals(candidateUserId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Bạn không có quyền rút đơn ứng tuyển của người dùng khác");
        }

        ApplicationStatus previous = application.getStatus();
        application.transitionTo(ApplicationStatus.WITHDRAWN);
        application.appendHistory("WITHDRAWN", previous, ApplicationStatus.WITHDRAWN, "Ứng viên rút đơn ứng tuyển", candidateUserId);
        Application saved = applicationRepository.save(application);
        log.info("Ứng viên userId={} đã rút đơn applicationId={}", candidateUserId, applicationId);
        return ApplicationResponse.from(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ApplicationResponse> listJobApplicationsForRecruiter(Long jobId, Long recruiterUserId, int page, int size) {
        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new BusinessException(ErrorCode.JOB_NOT_FOUND));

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

        ensureRecruiterOwnsApplication(application, recruiterUserId);

        if (request.getStatus() == ApplicationStatus.WITHDRAWN) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Nhà tuyển dụng không thể chuyển đơn sang trạng thái WITHDRAWN");
        }

        ApplicationStatus previous = application.getStatus();
        application.transitionTo(request.getStatus());
        application.appendHistory("STATUS_CHANGED", previous, request.getStatus(), null, recruiterUserId);
        Application saved = applicationRepository.save(application);
        log.info("Nhà tuyển dụng userId={} cập nhật đơn applicationId={} -> {}",
                recruiterUserId, applicationId, request.getStatus());
        return ApplicationResponse.forRecruiter(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public ApplicationDetailResponse getApplicationDetailForRecruiter(Long applicationId, Long recruiterUserId) {
        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.APPLICATION_NOT_FOUND));

        ensureRecruiterOwnsApplication(application, recruiterUserId);
        if (application.getStatus() == ApplicationStatus.WITHDRAWN) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Ứng viên đã rút đơn ứng tuyển nên không thể truy cập hồ sơ chi tiết");
        }

        CandidateContactDTO candidate = null;
        try {
            candidate = external.getCandidateContact(application.getCandidateId());
        } catch (BusinessException ex) {
            log.warn("Không thể lấy thông tin liên hệ ứng viên cho applicationId={}: {}", applicationId, ex.getMessage());
        }

        CvSummaryDTO cvSummary = null;
        try {
            if (application.getCvId() != null) {
                cvSummary = external.getCvSummary(application.getCvId());
            }
        } catch (BusinessException ex) {
            log.warn("Không thể lấy tóm tắt CV cho applicationId={}: {}", applicationId, ex.getMessage());
        }

        return new ApplicationDetailResponse(
                ApplicationResponse.forRecruiter(application),
                candidate,
                cvSummary,
                application.getCvId() != null);
    }

    @Override
    @Transactional(readOnly = true)
    public byte[] downloadApplicationCvForRecruiter(Long applicationId, Long recruiterUserId) {
        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.APPLICATION_NOT_FOUND));

        ensureRecruiterOwnsApplication(application, recruiterUserId);
        if (application.getStatus() == ApplicationStatus.WITHDRAWN || application.getCvId() == null) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Không có quyền tải CV cho hồ sơ đã rút hoặc không đính kèm CV");
        }

        byte[] pdf = external.downloadCvFile(application.getCvId());
        if (pdf == null || pdf.length == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Tệp PDF của CV hiện không khả dụng");
        }
        return pdf;
    }

    @Override
    @Transactional
    public ApplicationResponse updateApplicationAtsByRecruiter(
            Long applicationId, Long recruiterUserId, UpdateApplicationAtsRequest request) {
        Application application = applicationRepository.findForUpdateById(applicationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.APPLICATION_NOT_FOUND));

        ensureRecruiterOwnsApplication(application, recruiterUserId);
        if (application.getStatus() == ApplicationStatus.WITHDRAWN) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Không thể cập nhật thông tin ATS cho đơn đã rút");
        }

        List<String> changes = new ArrayList<>();
        if (request.shortlisted() != null && !Objects.equals(application.getShortlisted(), request.shortlisted())) {
            application.setShortlisted(request.shortlisted());
            changes.add(request.shortlisted() ? "Đánh dấu ứng viên tiềm năng" : "Bỏ đánh dấu tiềm năng");
        }
        if (request.rating() != null && !Objects.equals(application.getRating(), request.rating())) {
            application.setRating(request.rating());
            changes.add("Đánh giá " + request.rating() + "/5 sao");
        }
        if (request.internalNotes() != null) {
            String normalized = request.internalNotes().isBlank() ? null : request.internalNotes().trim();
            if (!Objects.equals(application.getInternalNotes(), normalized)) {
                application.setInternalNotes(normalized);
                changes.add("Cập nhật ghi chú nội bộ");
            }
        }

        if (!changes.isEmpty()) {
            application.appendHistory(
                    "ATS_UPDATED",
                    application.getStatus(),
                    application.getStatus(),
                    String.join(" · ", changes),
                    recruiterUserId);
        }

        Application saved = applicationRepository.save(application);
        return ApplicationResponse.forRecruiter(saved);
    }

    @Override
    @Transactional
    public BulkUpdateApplicationsResponse bulkUpdateApplicationsByRecruiter(
            Long recruiterUserId, BulkUpdateApplicationsRequest request) {
        if (request.status() == null && request.shortlisted() == null) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Vui lòng chọn trạng thái đích hoặc hành động đánh dấu tiềm năng");
        }
        if (request.status() == ApplicationStatus.WITHDRAWN) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Nhà tuyển dụng không thể chuyển đơn sang trạng thái WITHDRAWN");
        }

        List<ApplicationResponse> updated = new ArrayList<>();
        List<BulkUpdateApplicationsResponse.SkippedItem> skipped = new ArrayList<>();

        for (Long appId : new LinkedHashSet<>(request.applicationIds())) {
            Application application = applicationRepository.findForUpdateById(appId).orElse(null);
            if (application == null) {
                skipped.add(new BulkUpdateApplicationsResponse.SkippedItem(appId, "Không tìm thấy hồ sơ"));
                continue;
            }
            if (!Objects.equals(application.getJob().getPostedBy(), recruiterUserId)) {
                skipped.add(new BulkUpdateApplicationsResponse.SkippedItem(appId, "Không thuộc quyền quản lý của bạn"));
                continue;
            }
            if (application.getStatus() == ApplicationStatus.WITHDRAWN) {
                skipped.add(new BulkUpdateApplicationsResponse.SkippedItem(appId, "Ứng viên đã rút đơn"));
                continue;
            }

            ApplicationStatus previous = application.getStatus();
            if (request.status() != null && request.status() != previous) {
                if (!previous.canTransitionTo(request.status())) {
                    skipped.add(new BulkUpdateApplicationsResponse.SkippedItem(
                            appId, "Không thể chuyển từ " + previous + " sang " + request.status()));
                    continue;
                }
                application.transitionTo(request.status());
            }

            if (request.shortlisted() != null) {
                application.setShortlisted(request.shortlisted());
            }

            application.appendHistory(
                    "BULK_UPDATED",
                    previous,
                    application.getStatus(),
                    request.note() != null && !request.note().isBlank() ? request.note().trim() : "Cập nhật hàng loạt",
                    recruiterUserId);

            Application saved = applicationRepository.save(application);
            updated.add(ApplicationResponse.forRecruiter(saved));
        }

        return new BulkUpdateApplicationsResponse(updated, skipped);
    }

    private void ensureRecruiterOwnsApplication(Application application, Long recruiterUserId) {
        if (!Objects.equals(application.getJob().getPostedBy(), recruiterUserId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Bạn không có quyền truy cập hoặc cập nhật đơn ứng tuyển của tin tuyển dụng này");
        }
    }
}
