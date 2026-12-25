package com.timviecnhanh.job.job.service.impl;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.job.dto.request.JobSearchCriteria;
import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.dto.response.JobSnapshotDTO;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.entity.JobSkill;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.mapper.JobMapper;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.job.repository.JobSkillRepository;
import com.timviecnhanh.job.job.service.JobQueryService;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import lombok.RequiredArgsConstructor;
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
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Triển khai truy vấn công khai kho JD (FR-05 / Mục 6.1 STT 8) và API nội bộ cho AI Matching (Mục 6.2 STT 3).
 */
@Service
@RequiredArgsConstructor
public class JobQueryServiceImpl implements JobQueryService {

    /** Độ dài từ khóa tối thiểu để tận dụng InnoDB FULLTEXT Index mặc định của MySQL 8. */
    private static final int FULLTEXT_MIN_LENGTH = 3;

    private final JobRepository jobRepository;
    private final JobSkillRepository jobSkillRepository;
    private final JobMapper jobMapper;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<JobResponse> searchPublishedJobs(JobSearchCriteria criteria) {
        validateSearchCriteria(criteria);
        Instant now = Instant.now();
        String trimmedKeyword = criteria.keyword() == null ? null : criteria.keyword().trim();

        // Ưu tiên MySQL FULLTEXT cho từ khóa >= 3 ký tự; fallback sang LIKE khi từ khóa quá ngắn (VD: "IT", "AI", "Go")
        List<Long> fulltextMatchedIds = null;
        if (trimmedKeyword != null && trimmedKeyword.length() >= FULLTEXT_MIN_LENGTH) {
            List<Long> ids = jobRepository.findPublishedIdsByFulltext(trimmedKeyword, now);
            if (ids != null && !ids.isEmpty()) {
                fulltextMatchedIds = ids;
            }
        }

        final List<Long> ftIds = fulltextMatchedIds;
        Specification<Job> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            // Luôn chỉ hiển thị tin PUBLISHED và chưa hết hạn nộp hồ sơ (Mục 4.3)
            predicates.add(cb.equal(root.get("status"), JobStatus.PUBLISHED));
            predicates.add(cb.or(
                    cb.isNull(root.get("expiresAt")),
                    cb.greaterThan(root.get("expiresAt"), now)));

            if (ftIds != null) {
                predicates.add(root.get("id").in(ftIds));
            } else if (trimmedKeyword != null && !trimmedKeyword.isBlank()) {
                String pattern = "%" + trimmedKeyword.toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern),
                        cb.like(cb.lower(root.get("description")), pattern),
                        cb.like(cb.lower(root.get("requirements")), pattern)));
            }

            if (criteria.level() != null) {
                predicates.add(cb.equal(root.get("level"), criteria.level()));
            }
            if (criteria.workType() != null) {
                predicates.add(cb.equal(root.get("workType"), criteria.workType()));
            }
            if (criteria.location() != null && !criteria.location().isBlank()) {
                String locPattern = "%" + criteria.location().trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.like(cb.lower(root.get("location")), locPattern));
            }
            if (criteria.industry() != null && !criteria.industry().isBlank()) {
                String industryPattern = "%" + criteria.industry().trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.like(cb.lower(root.get("industry")), industryPattern));
            }
            if (criteria.riskLevel() != null) {
                predicates.add(cb.equal(root.get("riskLevel"), criteria.riskLevel()));
            }
            if (criteria.salaryMin() != null && criteria.salaryMin() > 0) {
                predicates.add(cb.or(
                        cb.greaterThanOrEqualTo(root.get("salaryMax"), criteria.salaryMin()),
                        cb.isTrue(root.get("salaryNegotiable"))));
            }
            if (criteria.salaryMax() != null) {
                predicates.add(cb.or(
                        cb.lessThanOrEqualTo(root.get("salaryMin"), criteria.salaryMax()),
                        cb.isTrue(root.get("salaryNegotiable"))));
            }
            if (criteria.experienceMinMonths() != null) {
                predicates.add(cb.greaterThanOrEqualTo(
                        root.get("minExperienceMonths"), criteria.experienceMinMonths()));
            }
            if (criteria.experienceMaxMonths() != null) {
                predicates.add(cb.lessThanOrEqualTo(
                        root.get("minExperienceMonths"), criteria.experienceMaxMonths()));
            }
            if (criteria.postedWithinDays() != null) {
                Instant since = now.minus(criteria.postedWithinDays(), ChronoUnit.DAYS);
                predicates.add(cb.greaterThanOrEqualTo(
                        cb.coalesce(root.get("publishedAt"), root.get("createdAt")), since));
            }
            if (criteria.skillId() != null && query != null) {
                Subquery<Long> skillSubquery = query.subquery(Long.class);
                Root<JobSkill> jsRoot = skillSubquery.from(JobSkill.class);
                skillSubquery.select(jsRoot.get("job").get("id"))
                        .where(cb.equal(jsRoot.get("skill").get("id"), criteria.skillId()));
                predicates.add(root.get("id").in(skillSubquery));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        PageRequest pageable = PageRequest.of(
                PageResponse.sanitizePage(criteria.page()),
                PageResponse.sanitizeSize(criteria.size()),
                resolveSafeSort(criteria.sortBy()));

        Page<Job> jobPage = jobRepository.findAll(spec, pageable);
        return mapJobPage(jobPage);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<JobResponse> searchPublishedJobsByCompany(Long companyId, int page, int size) {
        Page<Job> jobPage = jobRepository.findActivePublishedByCompanyId(
                companyId,
                Instant.now(),
                PageRequest.of(
                        PageResponse.sanitizePage(page),
                        PageResponse.sanitizeSize(size)));
        return mapJobPage(jobPage);
    }

    private PageResponse<JobResponse> mapJobPage(Page<Job> jobPage) {
        List<Long> jobIds = jobPage.getContent().stream().map(Job::getId).toList();
        Map<Long, List<JobSkill>> skillsByJob = jobIds.isEmpty()
                ? Collections.emptyMap()
                : jobSkillRepository.findAllByJobIdIn(jobIds).stream()
                .collect(Collectors.groupingBy(js -> js.getJob().getId()));

        return PageResponse.from(jobPage.map(j ->
                jobMapper.toResponse(j, skillsByJob.getOrDefault(j.getId(), Collections.emptyList()))));
    }

    @Override
    @Transactional(readOnly = true)
    public JobResponse getPublishedJobBySlug(String slug) {
        Job job = jobRepository.findBySlug(slug == null ? "" : slug.trim())
                .filter(j -> j.isAcceptingApplications(Instant.now()))
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.JOB_NOT_FOUND,
                        "Không tìm thấy tin tuyển dụng công khai với đường dẫn: " + slug));

        return jobMapper.toResponse(job, jobSkillRepository.findAllByJobId(job.getId()));
    }

    @Override
    @Transactional(readOnly = true)
    public List<JobSnapshotDTO> getPublishedSnapshotsForAi() {
        List<Job> publishedJobs = jobRepository.findAllActivePublished(Instant.now());
        if (publishedJobs.isEmpty()) {
            return Collections.emptyList();
        }

        List<Long> jobIds = publishedJobs.stream().map(Job::getId).toList();
        Map<Long, List<JobSkill>> skillsByJob = jobSkillRepository.findAllByJobIdIn(jobIds).stream()
                .collect(Collectors.groupingBy(js -> js.getJob().getId()));

        return publishedJobs.stream().map(job -> {
            List<JobSkill> jobSkills = skillsByJob.getOrDefault(job.getId(), Collections.emptyList());
            List<Long> requiredIds = jobSkills.stream()
                    .filter(js -> Boolean.TRUE.equals(js.getIsRequired()))
                    .map(js -> js.getSkill().getId())
                    .toList();
            List<Long> preferredIds = jobSkills.stream()
                    .filter(js -> !Boolean.TRUE.equals(js.getIsRequired()))
                    .map(js -> js.getSkill().getId())
                    .toList();

            return JobSnapshotDTO.builder()
                    .jobId(job.getId())
                    .version(job.getVersion())
                    .title(job.getTitle())
                    .companyId(job.getCompany().getId())
                    .companyName(job.getCompany().getName())
                    .level(job.getLevel())
                    .workType(job.getWorkType())
                    .location(job.getLocation())
                    .salaryMin(job.getSalaryMin())
                    .salaryMax(job.getSalaryMax())
                    .minEducation(job.getMinEducation())
                    .minExperienceMonths(job.getMinExperienceMonths())
                    .riskLevel(job.getRiskLevel())
                    .requiredSkillIds(requiredIds)
                    .preferredSkillIds(preferredIds)
                    .build();
        }).toList();
    }

    /**
     * Chỉ cho phép sắp xếp theo danh sách cột cố định (whitelist) để chống truyền thuộc tính tùy ý.
     */
    private Sort resolveSafeSort(String sortBy) {
        if (sortBy == null || sortBy.isBlank()) {
            return Sort.by(Sort.Direction.DESC, "createdAt")
                    .and(Sort.by(Sort.Direction.DESC, "id"));
        }
        return switch (sortBy.trim()) {
            case "latest" -> Sort.by(Sort.Direction.DESC, "createdAt")
                    .and(Sort.by(Sort.Direction.DESC, "id"));
            case "salaryDesc" -> Sort.by(Sort.Order.desc("salaryMax").nullsLast())
                    .and(Sort.by(Sort.Direction.DESC, "createdAt"))
                    .and(Sort.by(Sort.Direction.DESC, "id"));
            case "salaryAsc" -> Sort.by(Sort.Order.asc("salaryMin").nullsLast())
                    .and(Sort.by(Sort.Direction.DESC, "createdAt"))
                    .and(Sort.by(Sort.Direction.DESC, "id"));
            case "expiringSoon" -> Sort.by(Sort.Order.asc("expiresAt").nullsLast())
                    .and(Sort.by(Sort.Direction.DESC, "id"));
            default -> throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "sortBy chỉ nhận latest, salaryAsc, salaryDesc hoặc expiringSoon");
        };
    }

    private void validateSearchCriteria(JobSearchCriteria criteria) {
        if (criteria == null) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Thiếu tiêu chí tìm kiếm");
        }
        if ((criteria.salaryMin() != null && criteria.salaryMin() < 0)
                || (criteria.salaryMax() != null && criteria.salaryMax() < 0)
                || (criteria.salaryMin() != null && criteria.salaryMax() != null
                && criteria.salaryMin() > criteria.salaryMax())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Khoảng lương không hợp lệ");
        }
        if ((criteria.experienceMinMonths() != null && criteria.experienceMinMonths() < 0)
                || (criteria.experienceMaxMonths() != null && criteria.experienceMaxMonths() < 0)
                || (criteria.experienceMinMonths() != null && criteria.experienceMaxMonths() != null
                && criteria.experienceMinMonths() > criteria.experienceMaxMonths())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Khoảng kinh nghiệm không hợp lệ");
        }
        if (criteria.postedWithinDays() != null
                && (criteria.postedWithinDays() < 1 || criteria.postedWithinDays() > 365)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "postedWithinDays phải nằm trong khoảng 1–365 ngày");
        }
        if ((criteria.keyword() != null && criteria.keyword().length() > 200)
                || (criteria.location() != null && criteria.location().length() > 100)
                || (criteria.industry() != null && criteria.industry().length() > 120)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Từ khóa, địa điểm hoặc ngành nghề vượt quá độ dài cho phép");
        }
    }
}
