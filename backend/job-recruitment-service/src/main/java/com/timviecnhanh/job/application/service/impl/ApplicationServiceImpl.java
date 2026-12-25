package com.timviecnhanh.job.application.service.impl;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.timviecnhanh.job.application.dto.request.ApplyJobRequest;
import com.timviecnhanh.job.application.dto.request.BulkUpdateApplicationsRequest;
import com.timviecnhanh.job.application.dto.request.UpdateApplicationAtsRequest;
import com.timviecnhanh.job.application.dto.request.UpdateApplicationStatusRequest;
import com.timviecnhanh.job.application.dto.response.ApplicationDetailResponse;
import com.timviecnhanh.job.application.dto.response.ApplicationCvSnapshotResponse;
import com.timviecnhanh.job.application.dto.response.ApplicationResponse;
import com.timviecnhanh.job.application.dto.response.BulkUpdateApplicationsResponse;
import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.entity.ApplicationOffer;
import com.timviecnhanh.job.application.entity.ApplicationCvSnapshot;
import com.timviecnhanh.job.application.enums.ApplicationRecruitmentStage;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.enums.OfferStatus;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.application.repository.ApplicationOfferRepository;
import com.timviecnhanh.job.application.repository.ApplicationCvSnapshotRepository;
import com.timviecnhanh.job.application.service.ApplicationHistoryWriter;
import com.timviecnhanh.job.application.service.CvSnapshotPrivacy;
import com.timviecnhanh.job.application.service.ApplicationService;
import com.timviecnhanh.job.client.ExternalServiceGateway;
import com.timviecnhanh.job.client.dto.CandidateContactDTO;
import com.timviecnhanh.job.client.dto.CvSummaryDTO;
import com.timviecnhanh.job.client.dto.CvSnapshotDTO;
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
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import com.timviecnhanh.job.notification.service.NotificationService;
import com.timviecnhanh.job.notification.enums.NotificationType;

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
    private final ApplicationHistoryWriter historyWriter;
    private final ApplicationOfferRepository offerRepository;
    private final ApplicationCvSnapshotRepository snapshotRepository;
    private final ObjectMapper objectMapper;
    private final NotificationService notificationService;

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

        CvSnapshotDTO cvSnapshot = external.getCvSnapshot(
                request.getCvId(), candidateUserId, request.getExpectedVersion());
        if (cvSnapshot == null) {
            throw new BusinessException(ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE,
                    "Không thể tạo bản snapshot CV lúc ứng tuyển");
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
        try {
            Application saved = applicationRepository.saveAndFlush(application);
            persistCvSnapshot(saved, cvSnapshot);
            historyWriter.append(saved, "APPLIED", null, ApplicationStatus.PENDING, null,
                    ApplicationRecruitmentStage.APPLIED, "Ứng viên nộp hồ sơ",
                    candidateUserId, "CANDIDATE", null, null);
            notificationService.create(job.getPostedBy(),NotificationType.APPLICATION_NEW,
                    "Có hồ sơ ứng tuyển mới",
                    "Bạn nhận được hồ sơ mới cho vị trí "+job.getTitle()+".",
                    "APPLICATION",saved.getId(),"application:"+saved.getId()+":applied");
            log.info("Ứng viên userId={} đã nộp hồ sơ applicationId={} vào tin jobId={} (cvId={})",
                    candidateUserId, saved.getId(), jobId, request.getCvId());
            return toCandidateResponse(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new BusinessException(ErrorCode.DUPLICATE_APPLICATION);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ApplicationResponse> listMyApplications(Long candidateUserId, int page, int size) {
        return listMyApplications(candidateUserId, page, size, null, null, "newest");
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ApplicationResponse> listMyApplications(
            Long candidateUserId, int page, int size,
            String keyword, ApplicationStatus status, String sort) {
        String normalizedKeyword = keyword == null || keyword.isBlank()
                ? null : keyword.trim();
        if (normalizedKeyword != null && normalizedKeyword.length() > 200) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Từ khóa ứng tuyển tối đa 200 ký tự");
        }
        Sort.Direction direction = "oldest".equalsIgnoreCase(sort)
                ? Sort.Direction.ASC : Sort.Direction.DESC;
        Pageable pageable = PageRequest.of(
                Math.max(0, page),
                Math.min(Math.max(1, size), MAX_PAGE_SIZE),
                Sort.by(direction, "appliedAt"));
        Page<Application> result = applicationRepository.findForCandidate(
                candidateUserId, status, normalizedKeyword, pageable);
        Map<Long, List<ApplicationOffer>> offersByApplication = new HashMap<>();
        if (!result.getContent().isEmpty()) {
            List<Long> applicationIds = result.getContent().stream()
                    .map(Application::getId)
                    .filter(Objects::nonNull)
                    .toList();
            if (!applicationIds.isEmpty()) {
                for (ApplicationOffer offer : offerRepository
                        .findAllByApplicationIdInOrderByApplicationIdAscCreatedAtDesc(applicationIds)) {
                    offersByApplication.computeIfAbsent(
                            offer.getApplication().getId(), key -> new ArrayList<>())
                            .add(offer);
                }
            }
        }
        Page<ApplicationResponse> responses = result.map(application ->
                ApplicationResponse.from(application,
                        offersByApplication.getOrDefault(application.getId(), List.of())));
        populateCvSnapshotMetadata(responses.getContent(), false);
        return PageResponse.from(responses);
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
        ApplicationRecruitmentStage previousStage = stageOf(application);
        application.transitionTo(ApplicationStatus.WITHDRAWN);
        application.setRecruitmentStage(ApplicationRecruitmentStage.WITHDRAWN);
        historyWriter.append(application, "WITHDRAWN", previous, ApplicationStatus.WITHDRAWN,
                previousStage, ApplicationRecruitmentStage.WITHDRAWN, "Ứng viên rút đơn ứng tuyển",
                candidateUserId, "CANDIDATE", null, null);
        Application saved = applicationRepository.save(application);
        notificationService.create(application.getJob().getPostedBy(),NotificationType.APPLICATION_WITHDRAWN,
                "Ứng viên đã rút hồ sơ",
                "Một hồ sơ ứng tuyển đã được ứng viên rút.",
                "APPLICATION",saved.getId(),"application:"+saved.getId()+":withdrawn");
        log.info("Ứng viên userId={} đã rút đơn applicationId={}", candidateUserId, applicationId);
        return toCandidateResponse(saved);
    }

    @Override
    @Transactional(readOnly=true)
    public PageResponse<ApplicationResponse> listApplicationsForRecruiter(
            Long recruiterUserId,Long jobId,ApplicationStatus status,String keyword,int page,int size) {
        String normalized=keyword==null?"":keyword.trim();
        if(normalized.length()>200) normalized=normalized.substring(0,200);
        normalized=normalized.isEmpty()?null:
                normalized.toLowerCase(java.util.Locale.ROOT).replace("\\","\\\\").replace("%","\\%").replace("_","\\_");
        Pageable pageable=PageRequest.of(
                PageResponse.sanitizePage(page),
                PageResponse.sanitizeSize(size),
                Sort.by(Sort.Direction.DESC,"appliedAt","id"));
        Page<Application> result=applicationRepository.findAllForRecruiterCompany(
                recruiterUserId,jobId,status,normalized,pageable);
        Page<ApplicationResponse> responses=result.map(ApplicationResponse::forRecruiter);
        populateCvSnapshotMetadata(responses.getContent(),true);
        return PageResponse.from(responses);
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
        Page<ApplicationResponse> responses = result.map(ApplicationResponse::forRecruiter);
        populateCvSnapshotMetadata(responses.getContent(), true);
        return PageResponse.from(responses);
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
        ApplicationRecruitmentStage previousStage = stageOf(application);
        if (request.getStatus() == ApplicationStatus.OFFERED
                && !offerRepository.existsByApplicationIdAndStatusIn(
                        applicationId, List.of(OfferStatus.SENT, OfferStatus.ACCEPTED))) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ có thể chuyển sang OFFERED sau khi Offer được gửi thành công");
        }
        application.transitionTo(request.getStatus());
        ApplicationRecruitmentStage nextStage = ApplicationRecruitmentStage.fromLegacy(
                request.getStatus(), Boolean.TRUE.equals(application.getShortlisted()));
        application.setRecruitmentStage(nextStage);
        historyWriter.append(application, "STATUS_CHANGED", previous, request.getStatus(),
                previousStage, nextStage, null, recruiterUserId, "RECRUITER", null, null);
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
        ApplicationCvSnapshot snapshot = snapshotRepository.findByApplicationId(applicationId).orElse(null);
        if (snapshot != null) {
            cvSummary = snapshotSummary(snapshot);
        } else {
            try {
                if (application.getCvId() != null) {
                    cvSummary = external.getCvSummary(application.getCvId());
                    if (cvSummary != null) cvSummary.setSource("LIVE_CV_FALLBACK");
                }
            } catch (BusinessException ex) {
                log.warn("Không thể lấy tóm tắt CV cho applicationId={}: {}", applicationId, ex.getMessage());
            }
        }

        ApplicationResponse applicationResponse=ApplicationResponse.forRecruiter(application);
        if (snapshot != null) {
            applicationResponse.setCandidateName(candidateName(snapshot.getStructuredContent()));
        } else {
            try {
                Map<Long,String> names=external.getCandidateNames(List.of(application.getCandidateId()));
                applicationResponse.setCandidateName(names.get(application.getCandidateId()));
            } catch(BusinessException ex) {
                log.warn("Không thể tra cứu tên ứng viên theo batch cho applicationId={}: {}", applicationId, ex.getMessage());
            }
        }
        return new ApplicationDetailResponse(
                applicationResponse,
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

        ApplicationCvSnapshot snapshot = snapshotRepository.findByApplicationId(applicationId).orElse(null);
        if (snapshot != null) {
            if (snapshot.getPdf() == null || snapshot.getPdf().length == 0) {
                throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                        "Tệp PDF snapshot của CV hiện không khả dụng");
            }
            return snapshot.getPdf();
        }

        byte[] pdf = external.downloadCvFile(application.getCvId());
        if (pdf == null || pdf.length == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Tệp PDF của CV hiện không khả dụng");
        }
        return pdf;
    }

    @Override
    @Transactional(readOnly = true)
    public ApplicationCvSnapshotResponse getApplicationCvSnapshotForRecruiter(
            Long applicationId, Long recruiterUserId) {
        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.APPLICATION_NOT_FOUND));
        ensureRecruiterOwnsApplication(application, recruiterUserId);
        ApplicationCvSnapshot snapshot = snapshotRepository.findByApplicationId(applicationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                        "Hồ sơ cũ chưa có snapshot CV"));
        JsonNode structuredContent;
        JsonNode skills;
        JsonNode presentation;
        try {
            structuredContent = objectMapper.readTree(snapshot.getStructuredContent());
            skills = objectMapper.readTree(snapshot.getSkillsJson());
            presentation = objectMapper.readTree(snapshot.getPresentationJson());
        } catch (Exception exception) {
            throw new BusinessException(ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE,
                    "Dữ liệu snapshot CV không hợp lệ");
        }
        return ApplicationCvSnapshotResponse.from(
                snapshot, structuredContent, skills, presentation);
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

        ApplicationStatus originalStatus = application.getStatus();
        ApplicationRecruitmentStage originalStage = stageOf(application);
        List<String> changes = new ArrayList<>();
        if (request.shortlisted() != null && !Objects.equals(application.getShortlisted(), request.shortlisted())) {
            application.setShortlisted(request.shortlisted());
            changes.add(request.shortlisted() ? "Đánh dấu ứng viên tiềm năng" : "Bỏ đánh dấu tiềm năng");
            if (application.getStatus() == ApplicationStatus.REVIEWED) {
                application.setRecruitmentStage(request.shortlisted()
                        ? ApplicationRecruitmentStage.SHORTLISTED
                        : ApplicationRecruitmentStage.SCREENING);
            }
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
            historyWriter.append(application, "ATS_UPDATED",
                    application.getStatus(), application.getStatus(),
                    originalStage, stageOf(application), String.join(" · ", changes),
                    recruiterUserId, "RECRUITER", null, null);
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
            ApplicationRecruitmentStage previousStage = stageOf(application);
            boolean changed = false;
            if (request.status() != null && request.status() != previous) {
                if (!previous.canTransitionTo(request.status())) {
                    skipped.add(new BulkUpdateApplicationsResponse.SkippedItem(
                            appId, "Không thể chuyển từ " + previous + " sang " + request.status()));
                    continue;
                }
                if (request.status() == ApplicationStatus.OFFERED
                        && !offerRepository.existsByApplicationIdAndStatusIn(
                                appId, List.of(OfferStatus.SENT, OfferStatus.ACCEPTED))) {
                    skipped.add(new BulkUpdateApplicationsResponse.SkippedItem(
                            appId, "Chỉ có thể chuyển sang OFFERED sau khi Offer được gửi thành công"));
                    continue;
                }
                application.transitionTo(request.status());
                application.setRecruitmentStage(ApplicationRecruitmentStage.fromLegacy(
                        request.status(), Boolean.TRUE.equals(application.getShortlisted())));
                changed = true;
            }

            if (request.shortlisted() != null) {
                if (!Objects.equals(application.getShortlisted(), request.shortlisted())) {
                    application.setShortlisted(request.shortlisted());
                    if (application.getStatus() == ApplicationStatus.REVIEWED) {
                        application.setRecruitmentStage(request.shortlisted()
                                ? ApplicationRecruitmentStage.SHORTLISTED
                                : ApplicationRecruitmentStage.SCREENING);
                    }
                    changed = true;
                }
            }

            if (!changed) {
                skipped.add(new BulkUpdateApplicationsResponse.SkippedItem(appId, "Không có thay đổi"));
                continue;
            }
            historyWriter.append(application, "BULK_UPDATED",
                    previous, application.getStatus(), previousStage, stageOf(application),
                    request.note() != null && !request.note().isBlank()
                            ? request.note().trim() : "Cập nhật hàng loạt",
                    recruiterUserId, "RECRUITER", null, null);

            Application saved = applicationRepository.save(application);
            updated.add(ApplicationResponse.forRecruiter(saved));
        }

        return new BulkUpdateApplicationsResponse(updated, skipped);
    }

    private ApplicationResponse toCandidateResponse(Application application) {
        Page<ApplicationOffer> offersPage = offerRepository
                .findAllByApplicationIdOrderByCreatedAtDesc(application.getId(), PageRequest.of(0, 50));
        List<ApplicationOffer> offers = offersPage == null ? List.of() : offersPage.getContent();
        ApplicationResponse response = ApplicationResponse.from(application, offers);
        populateCvSnapshotMetadata(List.of(response), false);
        return response;
    }

    private void populateCvSnapshotMetadata(List<ApplicationResponse> responses, boolean includeCandidateName) {
        List<Long> applicationIds = responses.stream()
                .map(ApplicationResponse::getId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        Map<Long, ApplicationCvSnapshotRepository.MetadataProjection> snapshotsByApplicationId = new HashMap<>();
        if (!applicationIds.isEmpty()) {
            for (ApplicationCvSnapshotRepository.MetadataProjection snapshot
                    : snapshotRepository.findMetadataByApplicationIdIn(applicationIds)) {
                snapshotsByApplicationId.put(snapshot.getApplicationId(), snapshot);
            }
        }
        Set<Long> legacyCandidateIds = new HashSet<>();
        for (ApplicationResponse response : responses) {
            ApplicationCvSnapshotRepository.MetadataProjection snapshot =
                    snapshotsByApplicationId.get(response.getId());
            if (snapshot == null) {
                response.setSource("UNAVAILABLE");
                if (includeCandidateName) legacyCandidateIds.add(response.getCandidateId());
                continue;
            }
            response.setCvTitle(snapshot.getCvTitle());
            response.setCvVersion(snapshot.getCvVersion());
            response.setSnapshotAt(snapshot.getCreatedAt());
            response.setSource("APPLICATION_CV_SNAPSHOT");
            if (includeCandidateName) response.setCandidateName(candidateName(snapshot));
        }
        if (includeCandidateName && !legacyCandidateIds.isEmpty()) {
            legacyCandidateIds.removeIf(Objects::isNull);
            if (!legacyCandidateIds.isEmpty()) {
                try {
                    Map<Long,String> names=external.getCandidateNames(legacyCandidateIds.stream().toList());
                    for (ApplicationResponse response:responses) {
                        if (snapshotsByApplicationId.get(response.getId()) == null)
                            response.setCandidateName(names.get(response.getCandidateId()));
                    }
                } catch(BusinessException ex) {
                    log.warn("Không thể tra cứu batch tên ứng viên cho {} hồ sơ ATS: {}",
                            legacyCandidateIds.size(), ex.getMessage());
                }
            }
        }
    }

    private String candidateName(ApplicationCvSnapshotRepository.MetadataProjection snapshot) {
        return candidateName(snapshot.getStructuredContent(), snapshot.getApplicationId());
    }

    private String candidateName(String structuredContent) {
        return candidateName(structuredContent, null);
    }

    private String candidateName(String structuredContent, Long applicationId) {
        try {
            JsonNode raw = objectMapper.readTree(structuredContent);
            if (!CvSnapshotPrivacy.visible(raw, "personal")) return null;
            JsonNode filtered = CvSnapshotPrivacy.filter(raw);
            String name = filtered == null ? "" : filtered.path("personal").path("fullName").asText("").strip();
            return name.isBlank() ? null : name;
        } catch (JsonProcessingException exception) {
            log.warn("Không thể đọc danh tính từ snapshot applicationId={}", applicationId);
            return null;
        }
    }

    private void persistCvSnapshot(Application application, CvSnapshotDTO dto) {
        var existing = snapshotRepository.findByApplicationId(application.getId());
        if (existing != null && existing.isPresent()) return;
        ApplicationCvSnapshot snapshot = new ApplicationCvSnapshot();
        snapshot.setApplication(application);
        snapshot.setCvId(dto.getCvId());
        snapshot.setCvVersion(dto.getCvVersion());
        snapshot.setCvTitle(dto.getTitle());
        snapshot.setSourceType(dto.getSourceType());
        snapshot.setTemplateId(dto.getTemplateId());
        snapshot.setTemplateVersion(
                dto.getTemplateVersion() == null ? "1" : dto.getTemplateVersion());

        try {
            snapshot.setStructuredContent(dto.getStructuredContent() == null
                    ? "{}"
                    : objectMapper.writeValueAsString(dto.getStructuredContent()));
            snapshot.setSkillsJson(objectMapper.writeValueAsString(
                    dto.getSkills() == null ? List.of() : dto.getSkills()));
            JsonNode presentation = null;
            if (dto.getStructuredContent() != null) {
                presentation = dto.getStructuredContent().get("presentation");
                if (presentation == null) presentation = dto.getStructuredContent().get("themeConfig");
                if (presentation == null) presentation = dto.getStructuredContent().get("design");
            }
            snapshot.setPresentationJson(presentation == null
                    ? "{}"
                    : objectMapper.writeValueAsString(presentation));
        } catch (Exception exception) {
            throw new BusinessException(ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE,
                    "Không thể serialize snapshot CV");
        }

        byte[] pdf = dto.getPdf();
        if(pdf == null || pdf.length == 0) {
            throw new BusinessException(ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE,
                    "Không thể tạo PDF snapshot CV; hồ sơ ứng tuyển chưa được lưu");
        }
        snapshot.setPdf(pdf);
        snapshot.setPdfSha256(pdf == null ? null : sha256(pdf));
        snapshotRepository.save(snapshot);
    }

    private CvSummaryDTO snapshotSummary(ApplicationCvSnapshot snapshot) {
        try {
            JsonNode content=CvSnapshotPrivacy.filter(objectMapper.readTree(snapshot.getStructuredContent()));
            JsonNode skillsJson=objectMapper.readTree(snapshot.getSkillsJson());
            List<String> skills=new ArrayList<>();
            if(CvSnapshotPrivacy.visible(content,"skills") && skillsJson!=null && skillsJson.isArray()) {
                for(JsonNode skill:skillsJson) {
                    String name=skill.path("skillName").asText("");
                    if(name.isBlank()) name=skill.path("name").asText("");
                    if(!name.isBlank()) skills.add(name);
                }
            }
            String summary=null;
            if(CvSnapshotPrivacy.visible(content,"summary")) {
                summary=content.path("summary").asText("");
                if(summary.isBlank()) summary=content.path("personal").path("summary").asText("");
                if(summary.isBlank()) summary=null;
            }
            return CvSummaryDTO.builder()
                    .cvId(snapshot.getCvId())
                    .candidateId(snapshot.getApplication().getCandidateId())
                    .title(snapshot.getCvTitle())
                    .skills(skills)
                    .summary(summary)
                    .primary(false)
                    .cvVersion(snapshot.getCvVersion())
                    .snapshotAt(snapshot.getCreatedAt())
                    .source("APPLICATION_CV_SNAPSHOT")
                    .build();
        } catch (Exception exception) {
            throw new BusinessException(ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE,
                    "Không thể đọc tóm tắt snapshot CV");
        }
    }

    private String sha256(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 unavailable", exception);
        }
    }

    private void ensureRecruiterOwnsApplication(Application application, Long recruiterUserId) {
        if (!Objects.equals(application.getJob().getPostedBy(), recruiterUserId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Bạn không có quyền truy cập hoặc cập nhật đơn ứng tuyển của tin tuyển dụng này");
        }
    }

    private ApplicationRecruitmentStage stageOf(Application application) {
        if (application.getRecruitmentStage() != null) {
            return application.getRecruitmentStage();
        }
        return ApplicationRecruitmentStage.fromLegacy(
                application.getStatus(), Boolean.TRUE.equals(application.getShortlisted()));
    }
}
