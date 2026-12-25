package com.timviecnhanh.job.job.service.impl;

import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.client.dto.SubscriptionQuotaDTO;
import com.timviecnhanh.job.client.feign.SubscriptionFeignClient;
import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.common.util.SlugUtil;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.job.dto.request.AdminModerateJobRequest;
import com.timviecnhanh.job.job.dto.request.BulkCloseJobsRequest;
import com.timviecnhanh.job.job.dto.request.ExtendJobRequest;
import com.timviecnhanh.job.job.dto.request.JobSkillItemRequest;
import com.timviecnhanh.job.job.dto.request.SalaryTierRequest;
import com.timviecnhanh.job.job.dto.request.UpsertJobRequest;
import com.timviecnhanh.job.job.dto.response.BulkCloseJobsResponse;
import com.timviecnhanh.job.job.dto.response.JobAuditLogResponse;
import com.timviecnhanh.job.job.dto.response.JobDetailWorkspaceResponse;
import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.dto.response.AdminJobSummaryResponse;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.entity.JobAuditLog;
import com.timviecnhanh.job.job.entity.JobSkill;
import com.timviecnhanh.job.job.entity.SalaryTier;
import com.timviecnhanh.job.job.enums.EducationLevel;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.mapper.JobMapper;
import com.timviecnhanh.job.job.repository.JobAuditLogRepository;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.job.repository.JobSkillRepository;
import com.timviecnhanh.job.job.risk.JobRiskEvaluator;
import com.timviecnhanh.job.job.service.JobService;
import com.timviecnhanh.job.skill.entity.Skill;
import com.timviecnhanh.job.skill.repository.SkillRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Triển khai nghiệp vụ quản lý vòng đời tin tuyển dụng V2:
 * kiểm soát chỉnh sửa tin đã duyệt, kiểm tra hạn mức có khóa đồng bộ, phân biệt từ chối/ẩn và nhật ký kiểm toán.
 */
@Slf4j
@Service
public class JobServiceImpl implements JobService {


    private final JobRepository jobRepository;
    private final JobSkillRepository jobSkillRepository;
    private final CompanyRepository companyRepository;
    private final SkillRepository skillRepository;
    private final JobRiskEvaluator jobRiskEvaluator;
    private final JobMapper jobMapper;
    private final SubscriptionFeignClient subscriptionFeignClient;
    private final JobAuditLogRepository jobAuditLogRepository;
    private final ApplicationRepository applicationRepository;

    public JobServiceImpl(
            JobRepository jobRepository,
            JobSkillRepository jobSkillRepository,
            CompanyRepository companyRepository,
            SkillRepository skillRepository,
            JobRiskEvaluator jobRiskEvaluator,
            JobMapper jobMapper) {
        this(jobRepository, jobSkillRepository, companyRepository, skillRepository, jobRiskEvaluator, jobMapper, null, null, null);
    }

    @Autowired
    public JobServiceImpl(
            JobRepository jobRepository,
            JobSkillRepository jobSkillRepository,
            CompanyRepository companyRepository,
            SkillRepository skillRepository,
            JobRiskEvaluator jobRiskEvaluator,
            JobMapper jobMapper,
            @Autowired(required = false) SubscriptionFeignClient subscriptionFeignClient,
            @Autowired(required = false) JobAuditLogRepository jobAuditLogRepository,
            @Autowired(required = false) ApplicationRepository applicationRepository) {
        this.jobRepository = jobRepository;
        this.jobSkillRepository = jobSkillRepository;
        this.companyRepository = companyRepository;
        this.skillRepository = skillRepository;
        this.jobRiskEvaluator = jobRiskEvaluator;
        this.jobMapper = jobMapper;
        this.subscriptionFeignClient = subscriptionFeignClient;
        this.jobAuditLogRepository = jobAuditLogRepository;
        this.applicationRepository = applicationRepository;
    }

    @Override
    @Transactional
    public JobResponse createJob(Long recruiterUserId, UpsertJobRequest request) {
        Company company = companyRepository.findByOwnerUserId(recruiterUserId)
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.COMPANY_NOT_FOUND,
                        "Vui lòng khai báo hồ sơ doanh nghiệp trước khi tạo tin tuyển dụng"));

        validateBusinessFields(request);
        Map<Long, Skill> resolvedSkills = resolveRequestedSkills(request.skills());

        String tempSlug = "draft-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
        Job job = Job.builder()
                .company(company)
                .postedBy(recruiterUserId)
                .title(request.title().trim())
                .slug(tempSlug)
                .description(request.description().trim())
                .requirements(request.requirements().trim())
                .benefits(blankToNull(request.benefits()))
                .level(request.level())
                .workType(request.workType())
                .location(request.location().trim())
                .industry(blankToNull(request.industry()))
                .headcount(request.headcount() != null && request.headcount() >= 1 ? request.headcount() : 1)
                .salaryMin(request.salaryMin())
                .salaryMax(request.salaryMax())
                .salaryTiers(toSalaryTiers(request.salaryTiers()))
                .salaryNegotiable(Boolean.TRUE.equals(request.salaryNegotiable()))
                .minEducation(request.minEducation() != null ? request.minEducation() : EducationLevel.NONE)
                .minExperienceMonths(request.minExperienceMonths() != null ? request.minExperienceMonths() : 0)
                .sourceUrl(blankToNull(request.sourceUrl()))
                .riskLevel(RiskLevel.LOW)
                .riskSignals(new ArrayList<>())
                .status(JobStatus.DRAFT)
                .version(1)
                .expiresAt(request.expiresAt())
                .build();

        jobRiskEvaluator.applyRiskAssessment(job);

        Job saved = jobRepository.save(job);
        saved.setSlug(buildSeoSlug(saved.getTitle(), saved.getId()));
        saved = jobRepository.save(saved);

        List<JobSkill> savedSkills = saveJobSkills(saved, request.skills(), resolvedSkills);
        recordAudit(saved.getId(), recruiterUserId, "RECRUITER", "JOB_CREATED", null, JobStatus.DRAFT, null);
        return jobMapper.toResponse(saved, savedSkills);
    }

    @Override
    @Transactional
    public JobResponse updateJob(Long recruiterUserId, Long jobId, UpsertJobRequest request) {
        Job existing = findJobOwnedByRecruiter(jobId, recruiterUserId);

        if (request.expectedVersion() != null && !Objects.equals(existing.getVersion(), request.expectedVersion())) {
            throw new BusinessException(
                    ErrorCode.CONFLICT,
                    "Tin tuyển dụng đã được cập nhật bởi phiên làm việc khác (phiên bản hiện tại v"
                            + existing.getVersion() + "). Vui lòng tải lại trước khi lưu.");
        }

        validateBusinessFields(request);
        Map<Long, Skill> resolvedSkills = resolveRequestedSkills(request.skills());
        List<JobSkill> currentSkills = jobSkillRepository.findAllByJobId(jobId);

        boolean matchingContentChanged = hasMatchingRelevantChange(existing, currentSkills, request);
        boolean substantiveChanged = matchingContentChanged || hasOtherSubstantiveChange(existing, request);
        JobStatus previousStatus = existing.getStatus();

        existing.setTitle(request.title().trim());
        existing.setSlug(buildSeoSlug(existing.getTitle(), existing.getId()));
        existing.setDescription(request.description().trim());
        existing.setRequirements(request.requirements().trim());
        existing.setBenefits(blankToNull(request.benefits()));
        existing.setLevel(request.level());
        existing.setWorkType(request.workType());
        existing.setLocation(request.location().trim());
        existing.setIndustry(blankToNull(request.industry()));
        existing.setHeadcount(request.headcount() != null && request.headcount() >= 1 ? request.headcount() : 1);
        existing.setSalaryMin(request.salaryMin());
        existing.setSalaryMax(request.salaryMax());
        existing.setSalaryTiers(toSalaryTiers(request.salaryTiers()));
        existing.setSalaryNegotiable(Boolean.TRUE.equals(request.salaryNegotiable()));
        existing.setMinEducation(request.minEducation() != null ? request.minEducation() : EducationLevel.NONE);
        existing.setMinExperienceMonths(request.minExperienceMonths() != null ? request.minExperienceMonths() : 0);
        existing.setSourceUrl(blankToNull(request.sourceUrl()));
        existing.setExpiresAt(request.expiresAt());

        if (matchingContentChanged) {
            existing.incrementVersion();
        }

        // P0: Chỉnh sửa nội dung quan trọng trên tin PUBLISHED bắt buộc quay lại PENDING_REVIEW để kiểm duyệt lại
        String auditReason = null;
        if (previousStatus == JobStatus.PUBLISHED && substantiveChanged) {
            existing.transitionTo(JobStatus.PENDING_REVIEW);
            auditReason = "Chỉnh sửa nội dung quan trọng trên tin đang đăng; chuyển về Chờ duyệt để kiểm duyệt lại";
        }

        jobRiskEvaluator.applyRiskAssessment(existing);
        Job saved = jobRepository.save(existing);

        List<JobSkill> finalSkills = currentSkills;
        if (request.skills() != null) {
            jobSkillRepository.deleteAllByJobId(jobId);
            jobSkillRepository.flush();
            finalSkills = saveJobSkills(saved, request.skills(), resolvedSkills);
        }

        recordAudit(saved.getId(), recruiterUserId, "RECRUITER", "JOB_UPDATED", previousStatus, saved.getStatus(), auditReason);
        return jobMapper.toResponse(saved, finalSkills);
    }

    @Override
    @Transactional
    public JobResponse duplicateJob(Long recruiterUserId, Long jobId) {
        Job source = findJobOwnedByRecruiter(jobId, recruiterUserId);
        List<JobSkill> sourceSkills = jobSkillRepository.findAllByJobId(jobId);

        String copySuffix = " (Bản sao)";
        String rawTitle = source.getTitle() + copySuffix;
        if (rawTitle.length() > 200) {
            rawTitle = source.getTitle().substring(0, 200 - copySuffix.length()) + copySuffix;
        }

        Instant nextExpiry = source.getExpiresAt() != null && source.getExpiresAt().isAfter(Instant.now())
                ? source.getExpiresAt()
                : null;

        String tempSlug = "draft-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
        Job copy = Job.builder()
                .company(source.getCompany())
                .postedBy(recruiterUserId)
                .title(rawTitle)
                .slug(tempSlug)
                .description(source.getDescription())
                .requirements(source.getRequirements())
                .benefits(source.getBenefits())
                .level(source.getLevel())
                .workType(source.getWorkType())
                .location(source.getLocation())
                .industry(source.getIndustry())
                .headcount(source.getHeadcount() != null ? source.getHeadcount() : 1)
                .salaryMin(source.getSalaryMin())
                .salaryMax(source.getSalaryMax())
                .salaryTiers(source.getSalaryTiers() == null ? new ArrayList<>() : new ArrayList<>(source.getSalaryTiers()))
                .salaryNegotiable(Boolean.TRUE.equals(source.getSalaryNegotiable()))
                .minEducation(source.getMinEducation())
                .minExperienceMonths(source.getMinExperienceMonths())
                .sourceUrl(source.getSourceUrl())
                .riskLevel(RiskLevel.LOW)
                .riskSignals(new ArrayList<>())
                .status(JobStatus.DRAFT)
                .rejectionReason(null)
                .moderationAction(null)
                .moderatedAt(null)
                .moderatedBy(null)
                .publishedAt(null)
                .version(1)
                .expiresAt(nextExpiry)
                .build();

        jobRiskEvaluator.applyRiskAssessment(copy);

        Job saved = jobRepository.save(copy);
        saved.setSlug(buildSeoSlug(saved.getTitle(), saved.getId()));
        final Job finalSaved = jobRepository.save(saved);

        List<JobSkill> copiedSkills = sourceSkills.isEmpty()
                ? Collections.emptyList()
                : jobSkillRepository.saveAll(sourceSkills.stream()
                        .map(js -> JobSkill.builder()
                                .job(finalSaved)
                                .skill(js.getSkill())
                                .isRequired(js.getIsRequired())
                                .weight(js.getWeight())
                                .build())
                        .toList());

        recordAudit(finalSaved.getId(), recruiterUserId, "RECRUITER", "JOB_DUPLICATED", null, JobStatus.DRAFT,
                "Sao chép từ tin #" + source.getId());
        return jobMapper.toResponse(finalSaved, copiedSkills);
    }

    @Override
    @Transactional
    public JobResponse submitJobForReview(Long recruiterUserId, Long jobId) {
        Job job = findJobOwnedByRecruiter(jobId, recruiterUserId);
        validateDeadline(job.getExpiresAt());
        JobStatus previous = job.getStatus();
        if (previous != JobStatus.DRAFT) {
            throw new BusinessException(
                    ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ tin ở trạng thái DRAFT mới có thể gửi kiểm duyệt lần đầu");
        }
        enforceJobPostingQuota(recruiterUserId);
        job.transitionTo(JobStatus.PENDING_REVIEW);
        job.setRejectionReason(null);
        Job saved = jobRepository.save(job);
        recordAudit(saved.getId(), recruiterUserId, "RECRUITER", "JOB_SUBMITTED", previous, JobStatus.PENDING_REVIEW, null);
        return jobMapper.toResponse(saved, jobSkillRepository.findAllByJobId(jobId));
    }

    @Override
    @Transactional
    public JobResponse reopenJob(Long recruiterUserId, Long jobId, ExtendJobRequest request) {
        Job job = findJobOwnedByRecruiter(jobId, recruiterUserId);
        JobStatus previous = job.getStatus();
        if (previous != JobStatus.CLOSED && previous != JobStatus.HIDDEN) {
            throw new BusinessException(
                    ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ có thể mở lại hoặc gửi duyệt lại tin đang ở trạng thái CLOSED hoặc HIDDEN");
        }
        Instant targetExpiry = (request != null && request.expiresAt() != null)
                ? request.expiresAt()
                : job.getExpiresAt();
        validateDeadline(targetExpiry);
        enforceJobPostingQuota(recruiterUserId);
        job.setExpiresAt(targetExpiry);
        job.setRejectionReason(null);
        job.transitionTo(JobStatus.PENDING_REVIEW);
        jobRiskEvaluator.applyRiskAssessment(job);
        Job saved = jobRepository.save(job);
        recordAudit(saved.getId(), recruiterUserId, "RECRUITER", "JOB_REOPENED", previous, JobStatus.PENDING_REVIEW,
                previous == JobStatus.HIDDEN ? "Gửi duyệt lại sau khi chỉnh sửa" : "Mở lại tin đã đóng");
        return jobMapper.toResponse(saved, jobSkillRepository.findAllByJobId(jobId));
    }

    @Override
    @Transactional
    public JobResponse extendJob(Long recruiterUserId, Long jobId, ExtendJobRequest request) {
        Job job = findJobOwnedByRecruiter(jobId, recruiterUserId);
        if (job.getStatus() == JobStatus.HIDDEN || job.getStatus() == JobStatus.CLOSED) {
            throw new BusinessException(
                    ErrorCode.INVALID_STATE_TRANSITION,
                    "Tin đang ở trạng thái " + job.getStatus() + " cần sử dụng chức năng Mở lại / Gửi duyệt lại");
        }
        validateDeadline(request.expiresAt());
        Instant now = Instant.now();
        // Nếu gia hạn tin PUBLISHED đã hết hạn thì tin sẽ quay lại chiếm hạn mức hoạt động -> phải kiểm tra hạn mức
        if (job.isExpired(now)) {
            enforceJobPostingQuota(recruiterUserId);
        }
        job.setExpiresAt(request.expiresAt());
        Job saved = jobRepository.save(job);
        recordAudit(saved.getId(), recruiterUserId, "RECRUITER", "JOB_EXTENDED", saved.getStatus(), saved.getStatus(),
                "Gia hạn đến " + request.expiresAt());
        return jobMapper.toResponse(saved, jobSkillRepository.findAllByJobId(jobId));
    }

    @Override
    @Transactional
    public JobResponse closeJob(Long recruiterUserId, Long jobId) {
        Job job = findJobOwnedByRecruiter(jobId, recruiterUserId);
        JobStatus previous = job.getStatus();
        job.transitionTo(JobStatus.CLOSED);
        Job saved = jobRepository.save(job);
        recordAudit(saved.getId(), recruiterUserId, "RECRUITER", "JOB_CLOSED", previous, JobStatus.CLOSED, null);
        return jobMapper.toResponse(saved, jobSkillRepository.findAllByJobId(jobId));
    }

    @Override
    @Transactional
    public BulkCloseJobsResponse bulkCloseJobs(Long recruiterUserId, BulkCloseJobsRequest request) {
        List<JobResponse> updated = new ArrayList<>();
        List<BulkCloseJobsResponse.SkippedJob> skipped = new ArrayList<>();

        for (Long jobId : new LinkedHashSet<>(request.jobIds())) {
            Job job = jobRepository.findWithCompanyById(jobId).orElse(null);
            if (job == null) {
                skipped.add(new BulkCloseJobsResponse.SkippedJob(jobId, "Không tìm thấy tin tuyển dụng"));
                continue;
            }
            if (!isOwnedByRecruiter(job, recruiterUserId)) {
                skipped.add(new BulkCloseJobsResponse.SkippedJob(jobId, "Không thuộc quyền quản lý của doanh nghiệp bạn"));
                continue;
            }
            if (job.getStatus() != JobStatus.PUBLISHED) {
                skipped.add(new BulkCloseJobsResponse.SkippedJob(
                        jobId, "Chỉ có thể đóng tin đang ở trạng thái PUBLISHED (hiện tại: " + job.getStatus() + ")"));
                continue;
            }
            job.transitionTo(JobStatus.CLOSED);
            Job saved = jobRepository.save(job);
            recordAudit(saved.getId(), recruiterUserId, "RECRUITER", "JOB_CLOSED", JobStatus.PUBLISHED, JobStatus.CLOSED,
                    "Đóng hàng loạt");
            updated.add(jobMapper.toResponse(saved, jobSkillRepository.findAllByJobId(jobId)));
        }

        return new BulkCloseJobsResponse(updated, skipped);
    }

    @Override
    @Transactional(readOnly = true)
    public JobDetailWorkspaceResponse getJobDetailForRecruiter(Long recruiterUserId, Long jobId) {
        Job job = findJobOwnedByRecruiter(jobId, recruiterUserId);
        List<JobSkill> skills = jobSkillRepository.findAllByJobId(jobId);

        List<Application> applications = applicationRepository == null
                ? Collections.emptyList()
                : applicationRepository.findAllByJobId(jobId).stream()
                        .filter(a -> a.getStatus() != ApplicationStatus.WITHDRAWN)
                        .toList();

        long pending = applications.stream().filter(a -> a.getStatus() == ApplicationStatus.PENDING).count();
        long reviewed = applications.stream().filter(a -> a.getStatus() == ApplicationStatus.REVIEWED).count();
        long interviewing = applications.stream().filter(a -> a.getStatus() == ApplicationStatus.INTERVIEWING).count();
        long offered = applications.stream().filter(a -> a.getStatus() == ApplicationStatus.OFFERED).count();
        long rejected = applications.stream().filter(a -> a.getStatus() == ApplicationStatus.REJECTED).count();

        JobDetailWorkspaceResponse.ApplicationStats stats = new JobDetailWorkspaceResponse.ApplicationStats(
                applications.size(), pending, reviewed, interviewing, offered, rejected);

        List<JobAuditLogResponse> auditLogs = jobAuditLogRepository == null
                ? Collections.emptyList()
                : jobAuditLogRepository.findTop50ByJobIdOrderByCreatedAtDescIdDesc(jobId).stream()
                        .map(JobAuditLogResponse::from)
                        .toList();

        return new JobDetailWorkspaceResponse(
                jobMapper.toResponse(job, skills),
                stats,
                auditLogs,
                job.isExpired(Instant.now()));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<JobResponse> listMyJobs(Long recruiterUserId, int page, int size) {
        PageRequest pageable = PageRequest.of(PageResponse.sanitizePage(page), PageResponse.sanitizeSize(size));
        Page<Job> jobPage = jobRepository.findAllByPostedByOrderByCreatedAtDesc(recruiterUserId, pageable);
        return mapJobPageWithSkills(jobPage);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<JobResponse> listMyJobs(
            Long recruiterUserId, JobStatus status, Boolean expired, String keyword, String sort, int page, int size) {
        Sort sortSpec = switch (sort == null ? "newest" : sort) {
            case "oldest" -> Sort.by(Sort.Direction.ASC, "createdAt");
            case "expiresSoon" -> Sort.by(Sort.Order.asc("expiresAt").nullsLast());
            case "title" -> Sort.by(Sort.Direction.ASC, "title");
            default -> Sort.by(Sort.Direction.DESC, "createdAt");
        };
        PageRequest pageable = PageRequest.of(
                PageResponse.sanitizePage(page),
                PageResponse.sanitizeSize(size),
                sortSpec);

        Instant now = Instant.now();
        Specification<Job> spec = (root, query, cb) -> cb.equal(root.get("company").get("ownerUserId"), recruiterUserId);
        if (status != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("status"), status));
        }
        if (Boolean.TRUE.equals(expired)) {
            spec = spec.and((root, query, cb) -> cb.and(
                    cb.equal(root.get("status"), JobStatus.PUBLISHED),
                    cb.isNotNull(root.get("expiresAt")),
                    cb.lessThanOrEqualTo(root.get("expiresAt"), now)));
        } else if (Boolean.FALSE.equals(expired)) {
            spec = spec.and((root, query, cb) -> cb.or(
                    cb.isNull(root.get("expiresAt")),
                    cb.greaterThan(root.get("expiresAt"), now)));
        }
        if (keyword != null && !keyword.isBlank()) {
            String pattern = "%" + keyword.trim().toLowerCase() + "%";
            spec = spec.and((root, query, cb) -> cb.or(
                    cb.like(cb.lower(root.get("title")), pattern),
                    cb.like(cb.lower(root.get("location")), pattern),
                    cb.like(cb.lower(cb.coalesce(root.get("industry"), "")), pattern)));
        }

        Page<Job> jobPage = jobRepository.findAll(spec, pageable);
        return mapJobPageWithSkills(jobPage);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<JobResponse> listJobsForAdmin(JobStatus status, int page, int size) {
        return listJobsForAdmin(status, null, page, size);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<JobResponse> listJobsForAdmin(
            JobStatus status, String keyword, int page, int size) {
        return listJobsForAdmin(status, keyword, null, page, size);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<JobResponse> listJobsForAdmin(
            JobStatus status, String keyword, RiskLevel riskLevel, int page, int size) {
        PageRequest pageable = PageRequest.of(
                PageResponse.sanitizePage(page),
                PageResponse.sanitizeSize(size),
                Sort.by(Sort.Direction.DESC, "createdAt", "id"));

        String normalized=keyword==null?"":keyword.trim();
        if(normalized.length()>200) normalized=normalized.substring(0,200);
        final String escaped=normalized.isEmpty()?null:
                normalized.toLowerCase(Locale.ROOT).replace("\\","\\\\").replace("%","\\%").replace("_","\\_");
        final String pattern=escaped==null?null:"%"+escaped+"%";
        Specification<Job> spec=(root,query,cb)->{
            var predicates=new ArrayList<jakarta.persistence.criteria.Predicate>();
            if(status!=null) predicates.add(cb.equal(root.get("status"),status));
            if(riskLevel!=null) predicates.add(cb.equal(root.get("riskLevel"),riskLevel));
            if(pattern!=null) {
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")),pattern,'\\'),
                        cb.like(cb.lower(root.get("company").get("name")),pattern,'\\')));
            }
            query.distinct(true);
            return cb.and(predicates.toArray(jakarta.persistence.criteria.Predicate[]::new));
        };
        Page<Job> jobPage = jobRepository.findAll(spec, pageable);
        return mapJobPageWithSkills(jobPage);
    }

    @Override
    @Transactional(readOnly = true)
    public AdminJobSummaryResponse getAdminJobSummary() {
        return jobRepository.getAdminJobSummary(Instant.now().truncatedTo(ChronoUnit.MICROS));
    }

    @Override
    @Transactional
    public JobResponse moderateJob(Long jobId, AdminModerateJobRequest request) {
        Long adminUserId = null;
        try {
            var auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.getPrincipal() instanceof com.timviecnhanh.job.common.security.CurrentUser cu) {
                adminUserId = cu.userId();
            }
        } catch (Exception ignored) {
        }
        return moderateJob(jobId, request, adminUserId);
    }

    @Override
    @Transactional
    public JobResponse moderateJob(Long jobId, AdminModerateJobRequest request, Long adminUserId) {
        if (request.status() != JobStatus.PUBLISHED && request.status() != JobStatus.HIDDEN) {
            throw new BusinessException(
                    ErrorCode.INVALID_REQUEST,
                    "Admin chỉ được kiểm duyệt sang trạng thái PUBLISHED hoặc HIDDEN");
        }

        Job job = jobRepository.findWithCompanyById(jobId)
                .orElseThrow(() -> new BusinessException(ErrorCode.JOB_NOT_FOUND, "Không tìm thấy tin tuyển dụng id: " + jobId));

        JobStatus previous = job.getStatus();
        Instant now = Instant.now();
        String auditAction;
        String auditReason = null;

        if (request.status() == JobStatus.PUBLISHED) {
            validateDeadline(job.getExpiresAt());
            job.setRejectionReason(null);
            job.setModerationAction("APPROVED");
            job.setPublishedAt(now);
            auditAction = "JOB_APPROVED";
        } else {
            String reason = blankToNull(request.rejectionReason());
            job.setRejectionReason(reason);
            boolean isReject = previous == JobStatus.PENDING_REVIEW;
            job.setModerationAction(isReject ? "REJECTED" : "HIDDEN");
            auditAction = isReject ? "JOB_REJECTED" : "JOB_HIDDEN";
            auditReason = reason;
        }
        job.setModeratedAt(now);
        job.setModeratedBy(adminUserId);
        job.transitionTo(request.status());
        jobRiskEvaluator.applyRiskAssessment(job);
        Job saved = jobRepository.save(job);
        recordAudit(saved.getId(), adminUserId != null ? adminUserId : 0L, "ADMIN", auditAction, previous, saved.getStatus(), auditReason);
        log.info("Admin kiểm duyệt tin tuyển dụng id={} ({} -> {}, action={})", saved.getId(), previous, saved.getStatus(), auditAction);
        return jobMapper.toResponse(saved, jobSkillRepository.findAllByJobId(jobId));
    }

    private void enforceJobPostingQuota(Long recruiterUserId) {
        if (subscriptionFeignClient == null) {
            return;
        }
        // Khóa bi quan trên doanh nghiệp để tuần tự hóa các request gửi duyệt/mở lại đồng thời (tránh race condition vượt hạn mức)
        companyRepository.findForQuotaLockByOwnerUserId(recruiterUserId);

        int maxAllowed = 3;
        Instant now = Instant.now();
        try {
            ApiResponse<SubscriptionQuotaDTO> response = subscriptionFeignClient.getUserQuota(recruiterUserId, "RECRUITER");
            if (response == null || !response.isSuccess()) {
                throw new BusinessException(ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE,
                        "Dịch vụ gói dịch vụ tạm thời không phản hồi. Vui lòng thử lại sau.");
            }
            SubscriptionQuotaDTO dto = response.getData();
            if (dto == null) {
                throw new BusinessException(ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE,
                        "Subscription service không trả dữ liệu hạn mức.");
            }
            if (dto.getMaxActiveJobs() != null) {
                maxAllowed = Math.max(0, dto.getMaxActiveJobs());
            } else if (dto.isActivePaidPlan()
                    && (dto.getEndDate() == null || dto.getEndDate().isAfter(now))) {
                throw new BusinessException(ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE,
                        "Gói dịch vụ thiếu quyền lợi maxActiveJobs.");
            }
        } catch (BusinessException ex) {
            throw ex;
        } catch (Exception ex) {
            log.warn("Lỗi kết nối subscription-service khi kiểm tra hạn mức đăng tin cho recruiterId={}: {}",
                    recruiterUserId, ex.getMessage());
            throw new BusinessException(
                    ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE,
                    "Không thể xác minh hạn mức gói dịch vụ lúc này. Vui lòng thử lại sau ít phút.");
        }

        long currentActive = jobRepository.countActiveQuotaJobs(recruiterUserId, now);
        if (currentActive >= maxAllowed) {
            throw new BusinessException(
                    ErrorCode.JOB_POSTING_QUOTA_EXCEEDED,
                    "Bạn đã đạt giới hạn " + maxAllowed
                            + " tin đang hoạt động/chờ duyệt của gói hiện tại. Hãy đóng tin cũ hoặc nâng cấp gói dịch vụ.");
        }
    }

    private void recordAudit(Long jobId, Long actorUserId, String actorRole, String action,
                             JobStatus fromStatus, JobStatus toStatus, String reason) {
        if (jobAuditLogRepository == null || jobId == null) {
            return;
        }
        jobAuditLogRepository.save(JobAuditLog.builder()
                .jobId(jobId)
                .actorUserId(actorUserId != null ? actorUserId : 0L)
                .actorRole(actorRole)
                .action(action)
                .fromStatus(fromStatus != null ? fromStatus.name() : null)
                .toStatus(toStatus != null ? toStatus.name() : null)
                .reason(reason)
                .build());
    }

    private boolean isOwnedByRecruiter(Job job, Long recruiterUserId) {
        if (job.getCompany() != null && job.getCompany().getOwnerUserId() != null) {
            return Objects.equals(job.getCompany().getOwnerUserId(), recruiterUserId);
        }
        return Objects.equals(job.getPostedBy(), recruiterUserId);
    }

    private Job findJobOwnedByRecruiter(Long jobId, Long recruiterUserId) {
        Job job = jobRepository.findWithCompanyById(jobId)
                .orElseThrow(() -> new BusinessException(ErrorCode.JOB_NOT_FOUND, "Không tìm thấy tin tuyển dụng id: " + jobId));
        if (!isOwnedByRecruiter(job, recruiterUserId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN, "Bạn không có quyền truy cập hoặc chỉnh sửa tin tuyển dụng này");
        }
        return job;
    }

    private void validateBusinessFields(UpsertJobRequest request) {
        if (request.salaryMin() != null && request.salaryMax() != null
                && request.salaryMin() > request.salaryMax()) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "Mức lương tối thiểu (salaryMin) không được lớn hơn mức lương tối đa (salaryMax)");
        }
        if (request.headcount() != null && (request.headcount() < 1 || request.headcount() > 1000)) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "Số lượng tuyển (headcount) phải nằm trong khoảng từ 1 đến 1000");
        }
        validateDeadline(request.expiresAt());
    }

    private List<SalaryTier> toSalaryTiers(List<SalaryTierRequest> tiers) {
        if (tiers == null) return List.of();
        for (SalaryTierRequest tier : tiers) {
            if (tier.salaryMin() != null && tier.salaryMax() != null && tier.salaryMin() > tier.salaryMax()) {
                throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                        "Lương tối thiểu không được lớn hơn lương tối đa ở từng bậc");
            }
        }
        return tiers.stream()
                .map(tier -> new SalaryTier(tier.level(), tier.education(), tier.minExperienceMonths(),
                        tier.salaryMin(), tier.salaryMax(), tier.requirementNote()))
                .toList();
    }

    private void validateDeadline(Instant deadline) {
        if (deadline != null && !deadline.isAfter(Instant.now())) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "Hạn nộp hồ sơ (expiresAt) phải nằm ở thời điểm trong tương lai");
        }
    }

    private Map<Long, Skill> resolveRequestedSkills(List<JobSkillItemRequest> items) {
        if (items == null || items.isEmpty()) {
            return Collections.emptyMap();
        }
        List<Long> ids = items.stream().map(JobSkillItemRequest::skillId).distinct().toList();
        Map<Long, Skill> found = skillRepository.findAllByIdIn(ids).stream()
                .collect(Collectors.toMap(Skill::getId, Function.identity()));
        if (found.size() != ids.size()) {
            throw new BusinessException(ErrorCode.SKILL_NOT_FOUND, "Một hoặc nhiều mã kỹ năng không tồn tại trong từ điển");
        }
        return found;
    }

    private List<JobSkill> saveJobSkills(Job job, List<JobSkillItemRequest> items, Map<Long, Skill> resolvedSkills) {
        if (items == null || items.isEmpty()) {
            return Collections.emptyList();
        }
        Map<Long, JobSkillItemRequest> deduped = new LinkedHashMap<>();
        for (JobSkillItemRequest item : items) {
            deduped.put(item.skillId(), item);
        }

        List<JobSkill> entities = deduped.values().stream()
                .map(item -> JobSkill.builder()
                        .job(job)
                        .skill(resolvedSkills.get(item.skillId()))
                        .isRequired(item.isRequired() != null ? item.isRequired() : Boolean.TRUE)
                        .weight(item.weight() != null ? item.weight() : 1)
                        .build())
                .toList();
        return jobSkillRepository.saveAll(entities);
    }

    private boolean hasOtherSubstantiveChange(Job existing, UpsertJobRequest req) {
        return !Objects.equals(blankToNull(existing.getBenefits()), blankToNull(req.benefits()))
                || !Objects.equals(blankToNull(existing.getIndustry()), blankToNull(req.industry()))
                || !Objects.equals(existing.getHeadcount() != null ? existing.getHeadcount() : 1,
                        req.headcount() != null && req.headcount() >= 1 ? req.headcount() : 1)
                || !Objects.equals(Boolean.TRUE.equals(existing.getSalaryNegotiable()), Boolean.TRUE.equals(req.salaryNegotiable()))
                || !Objects.equals(blankToNull(existing.getSourceUrl()), blankToNull(req.sourceUrl()));
    }

    private boolean hasMatchingRelevantChange(Job existing, List<JobSkill> currentSkills, UpsertJobRequest req) {
        if (!Objects.equals(existing.getTitle(), req.title().trim())
                || !Objects.equals(existing.getDescription(), req.description().trim())
                || !Objects.equals(existing.getRequirements(), req.requirements().trim())
                || existing.getLevel() != req.level()
                || existing.getWorkType() != req.workType()
                || !Objects.equals(existing.getLocation(), req.location().trim())
                || !Objects.equals(existing.getSalaryMin(), req.salaryMin())
                || !Objects.equals(existing.getSalaryMax(), req.salaryMax())
                || !Objects.equals(existing.getSalaryTiers() == null ? List.of() : existing.getSalaryTiers(),
                        toSalaryTiers(req.salaryTiers()))
                || existing.getMinEducation() != (req.minEducation() != null ? req.minEducation() : EducationLevel.NONE)
                || !Objects.equals(existing.getMinExperienceMonths(),
                        req.minExperienceMonths() != null ? req.minExperienceMonths() : 0)) {
            return true;
        }
        if (req.skills() == null) {
            return false;
        }
        Map<Long, String> oldSig = currentSkills.stream().collect(Collectors.toMap(
                js -> js.getSkill().getId(),
                js -> js.getIsRequired() + ":" + js.getWeight(),
                (a, b) -> a));
        Map<Long, String> newSig = new LinkedHashMap<>();
        for (JobSkillItemRequest item : req.skills()) {
            boolean reqFlag = item.isRequired() != null ? item.isRequired() : true;
            int w = item.weight() != null ? item.weight() : 1;
            newSig.put(item.skillId(), reqFlag + ":" + w);
        }
        return !oldSig.equals(newSig);
    }

    private PageResponse<JobResponse> mapJobPageWithSkills(Page<Job> jobPage) {
        List<Long> jobIds = jobPage.getContent().stream().map(Job::getId).toList();
        Map<Long, List<JobSkill>> skillsByJobId = jobIds.isEmpty()
                ? Collections.emptyMap()
                : jobSkillRepository.findAllByJobIdIn(jobIds).stream()
                .collect(Collectors.groupingBy(js -> js.getJob().getId()));

        Page<JobResponse> mapped = jobPage.map(j ->
                jobMapper.toResponse(j, skillsByJobId.getOrDefault(j.getId(), Collections.emptyList())));
        return PageResponse.from(mapped);
    }

    private String buildSeoSlug(String title, Long id) {
        String base = SlugUtil.toSlug(title);
        if (base.isBlank()) {
            base = "job";
        }
        String suffix = "-" + id;
        int maxBaseLen = 220 - suffix.length();
        if (base.length() > maxBaseLen) {
            base = base.substring(0, maxBaseLen).replaceAll("-+$", "");
        }
        return base + suffix;
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
