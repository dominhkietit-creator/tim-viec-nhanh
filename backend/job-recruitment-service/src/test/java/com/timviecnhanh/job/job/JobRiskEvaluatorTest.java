package com.timviecnhanh.job.job;

import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.enums.JobLevel;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.job.risk.JobRiskAssessment;
import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.JobRiskEvaluator;
import com.timviecnhanh.job.job.risk.rules.FeeRequestKeywordRiskRule;
import com.timviecnhanh.job.job.risk.rules.MissingTaxCodeRiskRule;
import com.timviecnhanh.job.job.risk.rules.MissingVerificationLinkRiskRule;
import com.timviecnhanh.job.job.risk.rules.MultipleOpenReportsRiskRule;
import com.timviecnhanh.job.job.risk.rules.PersonalEmailContactRiskRule;
import com.timviecnhanh.job.job.risk.rules.UnusualInternSalaryRiskRule;
import com.timviecnhanh.job.job.risk.rules.UnverifiedCompanyRiskRule;
import com.timviecnhanh.job.report.enums.ReportStatus;
import com.timviecnhanh.job.report.repository.JobReportRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Kiểm thử đơn vị cho bộ máy chỉ báo rủi ro minh bạch JobRiskEvaluator và đủ 7 quy tắc (FR-05).
 */
@ExtendWith(MockitoExtension.class)
class JobRiskEvaluatorTest {

    @Mock private JobReportRepository jobReportRepository;
    @Mock private JobRepository jobRepository;

    private JobRiskEvaluator evaluator;

    @BeforeEach
    void setUp() {
        evaluator = new JobRiskEvaluator(
                List.of(
                        new UnverifiedCompanyRiskRule(),
                        new MissingTaxCodeRiskRule(),
                        new MissingVerificationLinkRiskRule(),
                        new FeeRequestKeywordRiskRule(),
                        new PersonalEmailContactRiskRule(),
                        new UnusualInternSalaryRiskRule(),
                        new MultipleOpenReportsRiskRule()
                ),
                jobReportRepository,
                jobRepository);
    }

    @Test
    @DisplayName("Doanh nghiệp VERIFIED, có MST + website, nội dung minh bạch -> LOW và không có cảnh báo")
    void cleanVerifiedJobShouldBeLowRisk() {
        Company company = Company.builder()
                .verificationStatus(VerificationStatus.VERIFIED)
                .taxCode("0312345678")
                .website("https://abc.vn")
                .build();
        Job job = Job.builder()
                .company(company)
                .level(JobLevel.INTERN)
                .salaryMax(6000000)
                .description("Tham gia dự án Spring Boot, liên hệ hr@abc.vn")
                .requirements("Java Core, SQL")
                .build();

        JobRiskAssessment res = evaluator.evaluate(new JobRiskContext(job, company, 0));

        assertThat(res.riskLevel()).isEqualTo(RiskLevel.LOW);
        assertThat(res.totalScore()).isZero();
        assertThat(res.riskSignals()).isEmpty();
    }

    @Test
    @DisplayName("Doanh nghiệp chưa VERIFIED và thiếu MST -> 3 điểm -> NEEDS_VERIFICATION kèm 2 lý do")
    void unverifiedCompanyWithoutTaxCodeShouldBeNeedsVerification() {
        Company company = Company.builder()
                .verificationStatus(VerificationStatus.UNVERIFIED)
                .taxCode(null)
                .website("https://newstartup.vn")
                .build();
        Job job = Job.builder()
                .company(company)
                .level(JobLevel.FRESHER)
                .description("Phát triển Web")
                .requirements("ReactJS")
                .build();

        JobRiskAssessment res = evaluator.evaluate(new JobRiskContext(job, company, 0));

        assertThat(res.riskLevel()).isEqualTo(RiskLevel.NEEDS_VERIFICATION);
        assertThat(res.totalScore()).isEqualTo(3);
        assertThat(res.riskSignals()).hasSize(2);
    }

    @Test
    @DisplayName("Nội dung yêu cầu đóng phí/đặt cọc -> HIGH_CAUTION và tuyệt đối KHÔNG kết luận 'lừa đảo'")
    void feeKeywordShouldTriggerHighCautionWithoutCallingItScam() {
        Company company = Company.builder()
                .verificationStatus(VerificationStatus.VERIFIED)
                .taxCode("0312345678")
                .website("https://abc.vn")
                .build();
        Job job = Job.builder()
                .company(company)
                .level(JobLevel.INTERN)
                .description("Ứng viên cần đặt cọc 500k tiền đồng phục trước khi nhận việc.")
                .requirements("Không yêu cầu kinh nghiệm")
                .build();

        JobRiskAssessment res = evaluator.evaluate(new JobRiskContext(job, company, 0));

        assertThat(res.riskLevel()).isEqualTo(RiskLevel.HIGH_CAUTION);
        assertThat(res.totalScore()).isGreaterThanOrEqualTo(4);
        assertThat(res.riskSignals())
                .isNotEmpty()
                .allSatisfy(msg -> assertThat(msg.toLowerCase()).doesNotContain("lừa đảo"));
    }

    @Test
    @DisplayName("Lương INTERN > 15 triệu + email @gmail.com + 2 báo cáo OPEN -> HIGH_CAUTION")
    void combinedSignalsShouldReachHighCaution() {
        Company company = Company.builder()
                .verificationStatus(VerificationStatus.VERIFIED)
                .taxCode("0312345678")
                .website("https://abc.vn")
                .build();
        Job job = Job.builder()
                .company(company)
                .level(JobLevel.INTERN)
                .salaryMax(25_000_000)
                .description("Gửi CV về hr.tuyendung@gmail.com")
                .requirements("Không cần kinh nghiệm")
                .build();

        JobRiskAssessment res = evaluator.evaluate(new JobRiskContext(job, company, 2));

        assertThat(res.riskLevel()).isEqualTo(RiskLevel.HIGH_CAUTION);
        assertThat(res.totalScore()).isEqualTo(4);
        assertThat(res.riskSignals()).hasSize(3);
    }

    @Test
    @DisplayName("recalculateForCompany tự cập nhật lại riskLevel của các JD khi công ty vừa được VERIFIED")
    void recalculateForCompanyShouldRefreshAllCompanyJobs() {
        Company verified = Company.builder()
                .id(101L)
                .verificationStatus(VerificationStatus.VERIFIED)
                .taxCode("0312345678")
                .website("https://abc.vn")
                .build();
        Job job = Job.builder()
                .id(801L)
                .company(verified)
                .level(JobLevel.INTERN)
                .description("Lập trình Java")
                .requirements("Java Core")
                .riskLevel(RiskLevel.NEEDS_VERIFICATION)
                .riskSignals(List.of("Cũ"))
                .build();

        when(jobRepository.findAllByCompanyId(101L)).thenReturn(List.of(job));
        when(jobReportRepository.countByJobIdAndStatus(801L, ReportStatus.OPEN)).thenReturn(0L);

        evaluator.recalculateForCompany(101L);

        assertThat(job.getRiskLevel()).isEqualTo(RiskLevel.LOW);
        assertThat(job.getRiskSignals()).isEmpty();
        verify(jobRepository).saveAll(List.of(job));
    }
}
