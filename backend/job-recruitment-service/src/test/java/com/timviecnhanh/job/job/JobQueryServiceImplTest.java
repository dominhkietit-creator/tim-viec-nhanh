package com.timviecnhanh.job.job;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.job.dto.request.JobSearchCriteria;
import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.dto.response.JobSnapshotDTO;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.entity.JobSkill;
import com.timviecnhanh.job.job.enums.JobLevel;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.enums.WorkType;
import com.timviecnhanh.job.job.mapper.JobMapper;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.job.repository.JobSkillRepository;
import com.timviecnhanh.job.job.service.impl.JobQueryServiceImpl;
import com.timviecnhanh.job.job.risk.rules.CredentialRequestRiskRule;
import com.timviecnhanh.job.skill.entity.Skill;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Kiểm thử đơn vị cho JobQueryServiceImpl (FULLTEXT, fallback từ khóa ngắn, chi tiết slug, snapshot cho AI).
 */
@ExtendWith(MockitoExtension.class)
class JobQueryServiceImplTest {

    @Mock private JobRepository jobRepository;
    @Mock private JobSkillRepository jobSkillRepository;

    private JobQueryServiceImpl queryService;

    @BeforeEach
    void setUp() {
        queryService = new JobQueryServiceImpl(jobRepository, jobSkillRepository, new JobMapper());
    }

    @Test
    @DisplayName("Tìm kiếm từ khóa >= 3 ký tự gọi FULLTEXT MySQL; từ khóa ngắn (< 3) dùng fallback không gọi FULLTEXT")
    @SuppressWarnings("unchecked")
    void searchShouldUseFulltextForLongKeywordAndFallbackForShortKeyword() {
        Company company = Company.builder().id(101L).name("ABC").verificationStatus(VerificationStatus.VERIFIED).build();
        Job job = Job.builder().id(801L).company(company).title("Java Spring Boot")
                .status(JobStatus.PUBLISHED).riskLevel(RiskLevel.LOW).build();

        when(jobRepository.findPublishedIdsByFulltext(eq("Spring Boot"), any(Instant.class)))
                .thenReturn(List.of(801L));
        when(jobRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(job)));
        when(jobSkillRepository.findAllByJobIdIn(List.of(801L))).thenReturn(List.of());

        PageResponse<JobResponse> longRes = queryService.searchPublishedJobs(
                JobSearchCriteria.builder().keyword("Spring Boot").page(0).size(20).build());
        assertThat(longRes.getContent()).hasSize(1);
        verify(jobRepository).findPublishedIdsByFulltext(eq("Spring Boot"), any(Instant.class));

        queryService.searchPublishedJobs(JobSearchCriteria.builder().keyword("Go").page(0).size(20).build());
        verify(jobRepository, never()).findPublishedIdsByFulltext(eq("Go"), any(Instant.class));
    }

    @Test
    @DisplayName("Xem chi tiết theo slug chỉ trả tin PUBLISHED, ẩn hoàn toàn tin DRAFT/HIDDEN (404)")
    void getPublishedJobBySlugShouldHideDraftJobs() {
        Company company = Company.builder().id(101L).name("ABC").build();
        Job draft = Job.builder().id(802L).company(company).slug("tin-nhap-802").status(JobStatus.DRAFT).build();
        when(jobRepository.findBySlug("tin-nhap-802")).thenReturn(Optional.of(draft));

        assertThatThrownBy(() -> queryService.getPublishedJobBySlug("tin-nhap-802"))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.JOB_NOT_FOUND);
    }

    @Test
    void getPublishedJobBySlugShouldHideExpiredPublishedJobs() {
        Job expired = Job.builder().id(803L).company(Company.builder().id(101L).name("ABC").build())
                .slug("expired-803").status(JobStatus.PUBLISHED)
                .expiresAt(Instant.now().minusSeconds(1)).build();
        when(jobRepository.findBySlug("expired-803")).thenReturn(Optional.of(expired));

        assertThatThrownBy(() -> queryService.getPublishedJobBySlug("expired-803"))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.JOB_NOT_FOUND);
    }

    @Test
    void invalidSearchRangesAndSortAreRejected() {
        assertThatThrownBy(() -> queryService.searchPublishedJobs(
                JobSearchCriteria.builder().salaryMin(30_000_000).salaryMax(10_000_000).build()))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.VALIDATION_ERROR);

        assertThatThrownBy(() -> queryService.searchPublishedJobs(
                JobSearchCriteria.builder().sortBy("unknown-column").build()))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
    }

    @Test
    @DisplayName("getPublishedSnapshotsForAi tách chính xác requiredSkillIds và preferredSkillIds kèm version")
    void publishedSnapshotsShouldSeparateRequiredAndPreferredSkills() {
        Company company = Company.builder().id(101L).name("ABC").build();
        Job job = Job.builder()
                .id(801L).version(3).company(company).title("Backend Java")
                .level(JobLevel.INTERN).workType(WorkType.INTERNSHIP).location("TP.HCM")
                .riskLevel(RiskLevel.LOW).status(JobStatus.PUBLISHED).build();
        Skill java = Skill.builder().id(1L).name("Java").normalizedName("java").build();
        Skill docker = Skill.builder().id(9L).name("Docker").normalizedName("docker").build();

        when(jobRepository.findAllActivePublished(any(Instant.class))).thenReturn(List.of(job));
        when(jobSkillRepository.findAllByJobIdIn(List.of(801L))).thenReturn(List.of(
                JobSkill.builder().job(job).skill(java).isRequired(true).weight(5).build(),
                JobSkill.builder().job(job).skill(docker).isRequired(false).weight(2).build()
        ));

        List<JobSnapshotDTO> snapshots = queryService.getPublishedSnapshotsForAi();

        assertThat(snapshots).hasSize(1);
        assertThat(snapshots.get(0).version()).isEqualTo(3);
        assertThat(snapshots.get(0).requiredSkillIds()).containsExactly(1L);
        assertThat(snapshots.get(0).preferredSkillIds()).containsExactly(9L);
    }

    @Test
    void publicDetailReturnsThePersistedRiskSnapshotLikeThePublicList() {
        Job job = Job.builder().id(800L).company(Company.builder().id(101L).name("ABC").build())
                .status(JobStatus.PUBLISHED).riskLevel(RiskLevel.LOW)
                .riskSignals(List.of("Đã lưu từ lần đánh giá gần nhất.")).build();
        when(jobRepository.findBySlug("old")).thenReturn(Optional.of(job));

        var detail = queryService.getPublishedJobBySlug("old");

        assertThat(detail.riskLevel()).isEqualTo(RiskLevel.LOW);
        assertThat(detail.riskSignals()).containsExactly("Đã lưu từ lần đánh giá gần nhất.");
    }

    @Test
    void securityAdviceIsNotACredentialRequest() {
        Job job = Job.builder().description("Không bao giờ chia sẻ mã OTP. Không yêu cầu ứng viên cung cấp mật khẩu.").build();
        assertThat(new CredentialRequestRiskRule().evaluate(
                new com.timviecnhanh.job.job.risk.JobRiskContext(job, null, 0))).isEmpty();
    }
}
