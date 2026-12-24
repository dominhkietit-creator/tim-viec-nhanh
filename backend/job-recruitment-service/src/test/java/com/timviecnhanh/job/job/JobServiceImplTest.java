package com.timviecnhanh.job.job;

import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.job.dto.request.AdminModerateJobRequest;
import com.timviecnhanh.job.job.dto.request.ExtendJobRequest;
import com.timviecnhanh.job.job.dto.request.JobSkillItemRequest;
import com.timviecnhanh.job.job.dto.request.SalaryTierRequest;
import com.timviecnhanh.job.job.dto.request.UpsertJobRequest;
import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.enums.EducationLevel;
import com.timviecnhanh.job.job.enums.JobLevel;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.enums.WorkType;
import com.timviecnhanh.job.job.mapper.JobMapper;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.job.repository.JobSkillRepository;
import com.timviecnhanh.job.job.risk.JobRiskEvaluator;
import com.timviecnhanh.job.job.service.impl.JobServiceImpl;
import com.timviecnhanh.job.skill.entity.Skill;
import com.timviecnhanh.job.skill.enums.SkillCategory;
import com.timviecnhanh.job.skill.repository.SkillRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verify;

/**
 * Kiểm thử đơn vị cho JobServiceImpl (tạo JD + slug + job_skills, tăng version, chống IDOR, vòng đời kiểm duyệt).
 */
@ExtendWith(MockitoExtension.class)
class JobServiceImplTest {

    @Mock private JobRepository jobRepository;
    @Mock private JobSkillRepository jobSkillRepository;
    @Mock private CompanyRepository companyRepository;
    @Mock private SkillRepository skillRepository;
    @Mock private JobRiskEvaluator jobRiskEvaluator;

    private JobServiceImpl jobService;

    @BeforeEach
    void setUp() {
        jobService = new JobServiceImpl(
                jobRepository, jobSkillRepository, companyRepository, skillRepository, jobRiskEvaluator, new JobMapper());
    }

    @Test
    @DisplayName("Tạo tin tuyển dụng mới khởi tạo ở DRAFT, sinh slug SEO kèm ID và lưu danh sách kỹ năng")
    void createJobShouldInitializeDraftWithSeoSlugAndSkills() {
        Company company = Company.builder()
                .id(101L).ownerUserId(2005L).name("ABC Soft").verificationStatus(VerificationStatus.VERIFIED).build();
        Skill javaSkill = Skill.builder()
                .id(1L).name("Java").normalizedName("java").category(SkillCategory.TECHNICAL).build();

        when(companyRepository.findByOwnerUserId(2005L)).thenReturn(Optional.of(company));
        when(skillRepository.findAllByIdIn(List.of(1L))).thenReturn(List.of(javaSkill));
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> {
            Job j = inv.getArgument(0);
            if (j.getId() == null) {
                j.setId(801L);
            }
            return j;
        });
        when(jobSkillRepository.saveAll(anyList())).thenAnswer(inv -> inv.getArgument(0));

        UpsertJobRequest req = new UpsertJobRequest(
                "Thực tập sinh Backend Java", "Mô tả công việc", "Yêu cầu Java Core",
                "Trợ cấp 5 triệu", JobLevel.INTERN, WorkType.INTERNSHIP, "TP. Hồ Chí Minh",
                4000000, 6000000, false, EducationLevel.COLLEGE, 0,
                "https://abc.vn/jobs/1", Instant.now().plus(30, ChronoUnit.DAYS),
                List.of(new JobSkillItemRequest(1L, true, 5)));

        JobResponse res = jobService.createJob(2005L, req);

        assertThat(res.id()).isEqualTo(801L);
        assertThat(res.status()).isEqualTo(JobStatus.DRAFT);
        assertThat(res.version()).isEqualTo(1);
        assertThat(res.slug()).isEqualTo("thuc-tap-sinh-backend-java-801");
        assertThat(res.skills()).hasSize(1);
        assertThat(res.skills().get(0).skillName()).isEqualTo("Java");
    }

    @Test
    @DisplayName("Lưu và trả về các bậc lương theo vị trí, học vấn")
    void createJobShouldPersistSalaryTiers() {
        Company company = Company.builder().id(101L).ownerUserId(2005L).name("ABC Soft").build();
        when(companyRepository.findByOwnerUserId(2005L)).thenReturn(Optional.of(company));
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> {
            Job job = inv.getArgument(0);
            if (job.getId() == null) job.setId(801L);
            return job;
        });
        List<SalaryTierRequest> tiers = List.of(new SalaryTierRequest(
                JobLevel.JUNIOR, EducationLevel.BACHELOR, 12, 16000000, 24000000, "Có kinh nghiệm Java"));
        UpsertJobRequest request = new UpsertJobRequest(
                "Java Developer", "Mô tả", "Yêu cầu", null, JobLevel.JUNIOR, WorkType.FULL_TIME,
                "TP.HCM", 16000000, 24000000, false, EducationLevel.BACHELOR, 12,
                null, null, List.of(), tiers);

        JobResponse response = jobService.createJob(2005L, request);

        assertThat(response.salaryTiers()).hasSize(1);
        assertThat(response.salaryTiers().get(0).salaryMin()).isEqualTo(16000000);
        assertThat(response.salaryTiers().get(0).requirementNote()).isEqualTo("Có kinh nghiệm Java");
    }

    @Test
    @DisplayName("Từ chối bậc lương có mức tối thiểu lớn hơn mức tối đa")
    void rejectInvalidSalaryTierRange() {
        Company company = Company.builder().id(101L).ownerUserId(2005L).build();
        when(companyRepository.findByOwnerUserId(2005L)).thenReturn(Optional.of(company));
        UpsertJobRequest request = new UpsertJobRequest(
                "Java", "Desc", "Req", null, JobLevel.JUNIOR, WorkType.FULL_TIME, "TP.HCM",
                10000000, 20000000, false, EducationLevel.BACHELOR, 0, null, null, List.of(),
                List.of(new SalaryTierRequest(JobLevel.JUNIOR, EducationLevel.BACHELOR, 0, 20000000, 10000000, "")));

        assertThatThrownBy(() -> jobService.createJob(2005L, request))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
    }

    @Test
    @DisplayName("Chặn tạo tin khi salaryMin > salaryMax (400 VALIDATION_ERROR)")
    void createJobWithInvalidSalaryRangeShouldFail() {
        Company company = Company.builder().id(101L).ownerUserId(2005L).build();
        when(companyRepository.findByOwnerUserId(2005L)).thenReturn(Optional.of(company));

        UpsertJobRequest req = new UpsertJobRequest(
                "Java", "Desc", "Req", null, JobLevel.INTERN, WorkType.INTERNSHIP,
                "TP.HCM", 10000000, 5000000, false, null, 0, null, null, List.of());

        assertThatThrownBy(() -> jobService.createJob(2005L, req))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
    }

    @Test
    @DisplayName("Cập nhật nội dung ảnh hưởng Matching tự động tăng version từ 1 lên 2")
    void updateJobMatchingFieldsShouldIncrementVersion() {
        Company company = Company.builder().id(101L).ownerUserId(2005L).name("ABC").build();
        Job existing = Job.builder()
                .id(801L).company(company).postedBy(2005L)
                .title("Java Intern").slug("java-intern-801").description("Cũ").requirements("Cũ")
                .level(JobLevel.INTERN).workType(WorkType.INTERNSHIP).location("TP.HCM")
                .minEducation(EducationLevel.COLLEGE).minExperienceMonths(0)
                .status(JobStatus.PUBLISHED).version(1).build();

        when(jobRepository.findWithCompanyById(801L)).thenReturn(Optional.of(existing));
        when(jobSkillRepository.findAllByJobId(801L)).thenReturn(List.of());
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));

        UpsertJobRequest req = new UpsertJobRequest(
                "Java Backend Intern", "Mô tả mới", "Yêu cầu mới", null,
                JobLevel.INTERN, WorkType.INTERNSHIP, "TP.HCM",
                5000000, 7000000, false, EducationLevel.COLLEGE, 0, null, null, null);

        JobResponse updated = jobService.updateJob(2005L, 801L, req);

        assertThat(updated.version()).isEqualTo(2);
        assertThat(updated.slug()).isEqualTo("java-backend-intern-801");
    }

    @Test
    @DisplayName("Chống IDOR: nhà tuyển dụng khác không thể sửa hoặc gửi duyệt tin không phải của mình (403)")
    void otherRecruiterCannotSubmitOrEditJob() {
        Company company = Company.builder().id(101L).ownerUserId(2005L).build();
        Job existing = Job.builder().id(801L).company(company).postedBy(2005L).status(JobStatus.DRAFT).build();
        when(jobRepository.findWithCompanyById(801L)).thenReturn(Optional.of(existing));

        assertThatThrownBy(() -> jobService.submitJobForReview(9999L, 801L))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.FORBIDDEN);
    }

    @Test
    @DisplayName("Vòng đời tin: NTD gửi duyệt (PENDING_REVIEW) -> Admin duyệt (PUBLISHED) -> NTD đóng tin (CLOSED)")
    void jobLifecycleTransitionsShouldSucceed() {
        Company company = Company.builder().id(101L).ownerUserId(2005L).name("ABC").build();
        Job job = Job.builder()
                .id(801L).company(company).postedBy(2005L).status(JobStatus.DRAFT).version(1).build();

        when(jobRepository.findWithCompanyById(801L)).thenReturn(Optional.of(job));
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jobSkillRepository.findAllByJobId(801L)).thenReturn(List.of());

        JobResponse submitted = jobService.submitJobForReview(2005L, 801L);
        assertThat(submitted.status()).isEqualTo(JobStatus.PENDING_REVIEW);

        JobResponse published = jobService.moderateJob(801L, new AdminModerateJobRequest(JobStatus.PUBLISHED));
        assertThat(published.status()).isEqualTo(JobStatus.PUBLISHED);
        verify(jobRiskEvaluator).applyRiskAssessment(job);

        JobResponse closed = jobService.closeJob(2005L, 801L);
        assertThat(closed.status()).isEqualTo(JobStatus.CLOSED);
    }

    @Test
    @DisplayName("Mở lại tin tính lại risk snapshot trước khi gửi duyệt")
    void reopenJobRecalculatesRiskSnapshot() {
        Instant expiry = Instant.now().plus(30, ChronoUnit.DAYS);
        Company company = Company.builder().id(101L).ownerUserId(2005L).name("ABC").build();
        Job job = Job.builder().id(801L).company(company).postedBy(2005L)
                .status(JobStatus.CLOSED).expiresAt(expiry).build();
        when(jobRepository.findWithCompanyById(801L)).thenReturn(Optional.of(job));
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jobSkillRepository.findAllByJobId(801L)).thenReturn(List.of());

        JobResponse reopened = jobService.reopenJob(2005L, 801L, new ExtendJobRequest(expiry));

        assertThat(reopened.status()).isEqualTo(JobStatus.PENDING_REVIEW);
        verify(jobRiskEvaluator).applyRiskAssessment(job);
    }

    @Test
    void expiredDraftCannotEnterReview() {
        Job job = Job.builder().id(801L).postedBy(2005L).status(JobStatus.DRAFT).expiresAt(Instant.EPOCH).build();
        when(jobRepository.findWithCompanyById(801L)).thenReturn(Optional.of(job));
        assertThatThrownBy(() -> jobService.submitJobForReview(2005L, 801L))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR);
        assertThat(job.getStatus()).isEqualTo(JobStatus.DRAFT);
    }

    @Test
    void expiredPendingJobCannotBePublished() {
        Job job = Job.builder().id(801L).status(JobStatus.PENDING_REVIEW).expiresAt(Instant.EPOCH).build();
        when(jobRepository.findWithCompanyById(801L)).thenReturn(Optional.of(job));
        assertThatThrownBy(() -> jobService.moderateJob(801L, new AdminModerateJobRequest(JobStatus.PUBLISHED)))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR);
        assertThat(job.getStatus()).isEqualTo(JobStatus.PENDING_REVIEW);
    }
}
