package com.timviecnhanh.job.discovery.service.impl;

import com.timviecnhanh.job.client.ExternalServiceGateway;
import com.timviecnhanh.job.client.dto.CvSummaryDTO;
import com.timviecnhanh.job.client.dto.DiscoverableCandidateDTO;
import com.timviecnhanh.job.client.dto.SubscriptionQuotaDTO;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.discovery.dto.response.CandidateAccessLogResponse;
import com.timviecnhanh.job.discovery.dto.response.CandidateDiscoveryResponse;
import com.timviecnhanh.job.discovery.entity.CandidateAccessLog;
import com.timviecnhanh.job.discovery.enums.AccessActionType;
import com.timviecnhanh.job.discovery.repository.CandidateAccessLogRepository;
import com.timviecnhanh.job.discovery.service.CandidateDiscoveryService;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.repository.JobRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.HashSet;
import java.util.Set;
import com.timviecnhanh.job.client.dto.CandidateDiscoveryPageDTO;

/**
 * Cài đặt nghiệp vụ Candidate Discovery (UC-04) với 4 lớp bảo vệ bắt buộc:
 * <ol>
 *     <li>Doanh nghiệp phải đã xác minh pháp nhân ({@code VERIFIED}).</li>
 *     <li>Doanh nghiệp phải có ít nhất 1 tin tuyển dụng đang {@code PUBLISHED}.</li>
 *     <li>Chống crawl hàng loạt trong cửa sổ ngắn (mặc định tối đa 30 lượt / 10 phút -> 429).</li>
 *     <li>Giới hạn hạn mức gói B2B theo số ứng viên duy nhất đã xem trong tháng UTC hiện tại -> 403.</li>
 * </ol>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class CandidateDiscoveryServiceImpl implements CandidateDiscoveryService {

    private static final int MAX_PAGE_SIZE = 50;

    private final CompanyRepository companyRepository;
    private final JobRepository jobRepository;
    private final CandidateAccessLogRepository accessLogRepository;
    private final ExternalServiceGateway externalServiceGateway;

    @Value("${app.discovery.rate-limit-window-minutes:10}")
    private int rateLimitWindowMinutes = 10;

    @Value("${app.discovery.rate-limit-max-views:30}")
    private int rateLimitMaxViews = 30;

    @Override
    @Transactional
    public CandidateDiscoveryResponse discoverCandidates(
            Long recruiterUserId,
            String position,
            String location,
            String workType,
            String skill,
            int page,
            int size,
            String clientIp) {
        return discoverCandidates(recruiterUserId,null,position,location,workType,
                null,null,skill,"updatedAt",page,size,clientIp);
    }

    @Override
    @Transactional
    public CandidateDiscoveryResponse discoverCandidates(
            Long recruiterUserId,String keyword,String position,String location,String workType,
            String education,Boolean openToWork,String skillId,String sort,
            int page,int size,String clientIp) {
        if(skillId!=null && !skillId.isBlank()) {
            throw new BusinessException(ErrorCode.DISCOVERY_SKILL_FILTER_UNAVAILABLE,
                    "Bộ lọc skillId chưa được hỗ trợ trong Candidate Discovery");
        }

        int remainingWindow = verifyRecruiterEligibilityAndRateLimit(recruiterUserId);

        SubscriptionQuotaDTO quota = externalServiceGateway.getRecruiterQuota(recruiterUserId);
        int monthlyLimit = (quota.getMaxCandidateDiscoveryViews() != null)
                ? quota.getMaxCandidateDiscoveryViews()
                : 0;
        if (Boolean.TRUE.equals(quota.getSubscriptionExpired())) {
            throw new BusinessException(ErrorCode.SUBSCRIPTION_EXPIRED);
        }
        if (monthlyLimit <= 0) {
            throw new BusinessException(ErrorCode.DISCOVERY_FEATURE_NOT_INCLUDED);
        }
        Instant monthStart = currentUtcMonthStart();
        long usedViews = accessLogRepository.countDistinctCandidatesViewedSince(recruiterUserId, monthStart);

        if (usedViews >= monthlyLimit) {
            throw new BusinessException(ErrorCode.DISCOVERY_QUOTA_EXCEEDED);
        }

        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), MAX_PAGE_SIZE);
        CandidateDiscoveryPageDTO discoveryPage=externalServiceGateway.searchDiscoverableCandidates(
                keyword,position,location,workType,education,openToWork,skillId,sort,safePage,safeSize);
        List<DiscoverableCandidateDTO> fetched=discoveryPage==null||discoveryPage.candidates()==null
                ?List.of():discoveryPage.candidates();

        // Lọc theo hạn mức còn lại để đảm bảo 1 lần gọi không vượt quá monthlyLimit
        List<DiscoverableCandidateDTO> allowed = new ArrayList<>();
        List<CandidateAccessLog> logsToSave = new ArrayList<>();
        String sanitizedIp = sanitizeIp(clientIp);
        long runningUsed = usedViews;

        List<Long> ids = fetched.stream().map(DiscoverableCandidateDTO::getCandidateId)
                .filter(id -> id != null && id > 0).distinct().limit(safeSize).toList();
        Set<Long> previouslyViewed = ids.isEmpty() ? Set.of()
                : new HashSet<>(accessLogRepository.viewedIds(recruiterUserId, ids, monthStart));
        Set<Long> pending = new HashSet<>(ids);
        for (DiscoverableCandidateDTO candidate : fetched) {
            if (allowed.size() >= remainingWindow) break;
            if (!pending.remove(candidate.getCandidateId())) continue;
            if (!previouslyViewed.contains(candidate.getCandidateId())) {
                if (runningUsed >= monthlyLimit) continue;
                runningUsed++;
            }

            allowed.add(candidate);
            logsToSave.add(CandidateAccessLog.builder()
                    .recruiterId(recruiterUserId)
                    .candidateId(candidate.getCandidateId())
                    .actionType(AccessActionType.VIEW_SUMMARY)
                    .ipAddress(sanitizedIp)
                    .build());
        }

        if (!logsToSave.isEmpty()) {
            // Enrich only the anonymous profiles admitted by both quota checks.
            var primaryIds = externalServiceGateway.primaryCvIds(
                    allowed.stream().map(DiscoverableCandidateDTO::getCandidateId).toList());
            allowed.forEach(candidate -> candidate.setPrimaryCvId(primaryIds.get(candidate.getCandidateId())));
            accessLogRepository.saveAll(logsToSave);
        }

        log.info("Recruiter userId={} tìm kiếm Candidate Discovery: trả {} ứng viên (quota {}/{})",
                recruiterUserId, allowed.size(), runningUsed, monthlyLimit);

        return CandidateDiscoveryResponse.builder()
                .planCode(quota.getPlanCode())
                .monthlyQuotaLimit(monthlyLimit)
                .distinctCandidatesViewedThisMonth(runningUsed)
                .remainingViewsThisMonth(Math.max(0, monthlyLimit - runningUsed))
                .candidates(allowed)
                .page(discoveryPage==null?safePage:discoveryPage.page())
                .size(discoveryPage==null?safeSize:discoveryPage.size())
                .totalElements(discoveryPage==null?0L:discoveryPage.totalElements())
                .totalPages(discoveryPage==null?0:discoveryPage.totalPages())
                .build();
    }

    @Override
    @Transactional
    public CvSummaryDTO viewCandidateCvSummary(Long recruiterUserId, Long candidateId, Long cvId, String clientIp) {
        verifyRecruiterEligibilityAndRateLimit(recruiterUserId);

        SubscriptionQuotaDTO quota = externalServiceGateway.getRecruiterQuota(recruiterUserId);
        int monthlyLimit = (quota.getMaxCandidateDiscoveryViews() != null)
                ? quota.getMaxCandidateDiscoveryViews()
                : 0;
        if (Boolean.TRUE.equals(quota.getSubscriptionExpired())) {
            throw new BusinessException(ErrorCode.SUBSCRIPTION_EXPIRED);
        }
        if (monthlyLimit <= 0) {
            throw new BusinessException(ErrorCode.DISCOVERY_FEATURE_NOT_INCLUDED);
        }
        Instant monthStart = currentUtcMonthStart();
        boolean alreadyViewedThisMonth = accessLogRepository.viewedIds(recruiterUserId, List.of(candidateId), monthStart)
                .contains(candidateId);
        if (!alreadyViewedThisMonth) {
            long usedViews = accessLogRepository.countDistinctCandidatesViewedSince(recruiterUserId, monthStart);
            if (monthlyLimit <= 0 || usedViews >= monthlyLimit) {
                throw new BusinessException(ErrorCode.DISCOVERY_QUOTA_EXCEEDED);
            }
        }

        CvSummaryDTO summary = externalServiceGateway.getCvSummary(cvId);
        if (!candidateId.equals(summary.getCandidateId()) || !cvId.equals(summary.getCvId()) || !summary.isPrimary()) {
            throw new BusinessException(ErrorCode.FORBIDDEN, "CV không thuộc ứng viên được yêu cầu");
        }
        accessLogRepository.save(CandidateAccessLog.builder()
                .recruiterId(recruiterUserId)
                .candidateId(candidateId)
                .actionType(AccessActionType.VIEW_CV)
                .ipAddress(sanitizeIp(clientIp))
                .build());

        return summary;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CandidateAccessLogResponse> listAccessLogsForAdmin(Long recruiterId, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), MAX_PAGE_SIZE),
                Sort.by(Sort.Direction.DESC, "accessedAt", "id"));
        Page<CandidateAccessLog> result = (recruiterId != null)
                ? accessLogRepository.findForAdminByRecruiterId(recruiterId, pageable)
                : accessLogRepository.findForAdmin(pageable);
        return PageResponse.from(result.map(CandidateAccessLogResponse::from));
    }

    private int verifyRecruiterEligibilityAndRateLimit(Long recruiterUserId) {
        Company company = companyRepository.findForDiscoveryByOwnerUserId(recruiterUserId)
                .orElseThrow(() -> new BusinessException(ErrorCode.COMPANY_NOT_VERIFIED));

        if (!company.isVerified()) {
            throw new BusinessException(ErrorCode.COMPANY_NOT_VERIFIED);
        }

        if (!jobRepository.hasOpenJob(company.getId(), JobStatus.PUBLISHED, Instant.now())) {
            throw new BusinessException(ErrorCode.DISCOVERY_ACCESS_DENIED,
                    "Doanh nghiệp cần có ít nhất 1 tin tuyển dụng đang công khai (PUBLISHED) để sử dụng Candidate Discovery");
        }

        Instant windowStart = Instant.now().minus(rateLimitWindowMinutes, ChronoUnit.MINUTES);
        long recentViews = accessLogRepository.countByRecruiterIdAndAccessedAtAfter(recruiterUserId, windowStart);
        if (recentViews >= rateLimitMaxViews) {
            log.warn("Phát hiện tần suất truy cập Discovery bất thường từ recruiterId={} ({} lượt/{} phút)",
                    recruiterUserId, recentViews, rateLimitWindowMinutes);
            throw new BusinessException(ErrorCode.DISCOVERY_RATE_LIMIT_EXCEEDED);
        }
        return rateLimitMaxViews - (int) recentViews;
    }

    private Instant currentUtcMonthStart() {
        return LocalDate.now(ZoneOffset.UTC)
                .withDayOfMonth(1)
                .atStartOfDay(ZoneOffset.UTC)
                .toInstant();
    }

    private String sanitizeIp(String rawIp) {
        if (rawIp == null || rawIp.isBlank()) {
            return null;
        }
        String firstIp = rawIp.split(",")[0].trim();
        return firstIp.length() > 45 ? firstIp.substring(0, 45) : firstIp;
    }
}
