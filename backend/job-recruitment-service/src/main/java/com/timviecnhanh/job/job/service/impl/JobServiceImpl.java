package com.timviecnhanh.job.job.service.impl;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.common.util.SlugUtil;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.job.dto.request.AdminModerateJobRequest;
import com.timviecnhanh.job.job.dto.request.JobSkillItemRequest;
import com.timviecnhanh.job.job.dto.request.SalaryTierRequest;
import com.timviecnhanh.job.job.dto.request.UpsertJobRequest;
import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.entity.JobSkill;
import com.timviecnhanh.job.job.entity.SalaryTier;
import com.timviecnhanh.job.job.enums.EducationLevel;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.mapper.JobMapper;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.job.repository.JobSkillRepository;
import com.timviecnhanh.job.job.risk.JobRiskEvaluator;
import com.timviecnhanh.job.job.service.JobService;
import com.timviecnhanh.job.skill.entity.Skill;
import com.timviecnhanh.job.skill.repository.SkillRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Triển khai nghiệp vụ quản lý tin tuyển dụng (FR-05 / Mục 4.3 / Mục 6.3.2).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class JobServiceImpl implements JobService {

    private final JobRepository jobRepository;
    private final JobSkillRepository jobSkillRepository;
    private final CompanyRepository companyRepository;
    private final SkillRepository skillRepository;
    private final JobRiskEvaluator jobRiskEvaluator;
    private final JobMapper jobMapper;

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

        // FR-05: Tự động tính chỉ báo rủi ro minh bạch ngay khi tạo tin tuyển dụng
        jobRiskEvaluator.applyRiskAssessment(job);

        Job saved = jobRepository.save(job);
        // Gắn slug SEO duy nhất theo định dạng <slug-tieu-de>-<id> (Bảng 08)
        saved.setSlug(buildSeoSlug(saved.getTitle(), saved.getId()));
        saved = jobRepository.save(saved);

        List<JobSkill> savedSkills = saveJobSkills(saved, request.skills(), resolvedSkills);
        return jobMapper.toResponse(saved, savedSkills);
    }

    @Override
    @Transactional
    public JobResponse updateJob(Long recruiterUserId, Long jobId, UpsertJobRequest request) {
        Job existing = findJobOwnedByRecruiter(jobId, recruiterUserId);

        if (existing.getStatus() == JobStatus.CLOSED || existing.getStatus() == JobStatus.HIDDEN) {
            throw new BusinessException(
                    ErrorCode.INVALID_STATE_TRANSITION,
                    "Không thể chỉnh sửa tin tuyển dụng đã ở trạng thái " + existing.getStatus());
        }

        validateBusinessFields(request);
        Map<Long, Skill> resolvedSkills = resolveRequestedSkills(request.skills());
        List<JobSkill> currentSkills = jobSkillRepository.findAllByJobId(jobId);

        // Mục 6.3.2: Tăng version (+1) khi sửa nội dung ảnh hưởng AI Matching để vô hiệu hóa Cache bên ai-service
        boolean matchingContentChanged = hasMatchingRelevantChange(existing, currentSkills, request);

        existing.setTitle(request.title().trim());
        existing.setSlug(buildSeoSlug(existing.getTitle(), existing.getId()));
        existing.setDescription(request.description().trim());
        existing.setRequirements(request.requirements().trim());
        existing.setBenefits(blankToNull(request.benefits()));
        existing.setLevel(request.level());
        existing.setWorkType(request.workType());
        existing.setLocation(request.location().trim());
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

        // FR-05: Tính lại chỉ báo rủi ro mỗi khi nội dung JD thay đổi
        jobRiskEvaluator.applyRiskAssessment(existing);

        Job saved = jobRepository.save(existing);

        List<JobSkill> finalSkills = currentSkills;
        if (request.skills() != null) {
            jobSkillRepository.deleteAllByJobId(jobId);
            jobSkillRepository.flush();
            finalSkills = saveJobSkills(saved, request.skills(), resolvedSkills);
        }

        return jobMapper.toResponse(saved, finalSkills);
    }

    @Override
    @Transactional
    public JobResponse submitJobForReview(Long recruiterUserId, Long jobId) {
        Job job = findJobOwnedByRecruiter(jobId, recruiterUserId);
        validateDeadline(job.getExpiresAt());
        job.transitionTo(JobStatus.PENDING_REVIEW);
        Job saved = jobRepository.save(job);
        return jobMapper.toResponse(saved, jobSkillRepository.findAllByJobId(jobId));
    }

    @Override
    @Transactional
    public JobResponse closeJob(Long recruiterUserId, Long jobId) {
        Job job = findJobOwnedByRecruiter(jobId, recruiterUserId);
        job.transitionTo(JobStatus.CLOSED);
        Job saved = jobRepository.save(job);
        return jobMapper.toResponse(saved, jobSkillRepository.findAllByJobId(jobId));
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
    public PageResponse<JobResponse> listJobsForAdmin(JobStatus status, int page, int size) {
        PageRequest pageable = PageRequest.of(
                PageResponse.sanitizePage(page),
                PageResponse.sanitizeSize(size),
                Sort.by(Sort.Direction.DESC, "createdAt"));

        Specification<Job> spec = (status == null)
                ? null
                : (root, query, cb) -> cb.equal(root.get("status"), status);
        Page<Job> jobPage = jobRepository.findAll(spec, pageable);
        return mapJobPageWithSkills(jobPage);
    }

    @Override
    @Transactional
    public JobResponse moderateJob(Long jobId, AdminModerateJobRequest request) {
        if (request.status() != JobStatus.PUBLISHED && request.status() != JobStatus.HIDDEN) {
            throw new BusinessException(
                    ErrorCode.INVALID_REQUEST,
                    "Admin chỉ được kiểm duyệt sang trạng thái PUBLISHED hoặc HIDDEN");
        }

        Job job = jobRepository.findWithCompanyById(jobId)
                .orElseThrow(() -> new BusinessException(ErrorCode.JOB_NOT_FOUND, "Không tìm thấy tin tuyển dụng id: " + jobId));

        if (request.status() == JobStatus.PUBLISHED) {
            validateDeadline(job.getExpiresAt());
        }
        job.transitionTo(request.status());
        Job saved = jobRepository.save(job);
        log.info("Admin kiểm duyệt tin tuyển dụng id={} -> {}", saved.getId(), saved.getStatus());
        return jobMapper.toResponse(saved, jobSkillRepository.findAllByJobId(jobId));
    }

    private Job findJobOwnedByRecruiter(Long jobId, Long recruiterUserId) {
        Job job = jobRepository.findWithCompanyById(jobId)
                .orElseThrow(() -> new BusinessException(ErrorCode.JOB_NOT_FOUND, "Không tìm thấy tin tuyển dụng id: " + jobId));
        // Chống IDOR: chỉ người đăng tin mới được thao tác trên tin của mình
        if (!Objects.equals(job.getPostedBy(), recruiterUserId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN, "Bạn không có quyền chỉnh sửa tin tuyển dụng này");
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
        // Loại bỏ skillId trùng trong request để tránh vi phạm UNIQUE(job_id, skill_id)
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
