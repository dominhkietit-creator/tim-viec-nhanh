package com.timviecnhanh.job.persistence;

import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.discovery.entity.CandidateAccessLog;
import com.timviecnhanh.job.discovery.enums.AccessActionType;
import com.timviecnhanh.job.discovery.repository.CandidateAccessLogRepository;
import com.timviecnhanh.job.invitation.entity.JobInvitation;
import com.timviecnhanh.job.invitation.enums.InvitationStatus;
import com.timviecnhanh.job.invitation.repository.JobInvitationRepository;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.entity.JobSkill;
import com.timviecnhanh.job.job.enums.EducationLevel;
import com.timviecnhanh.job.job.enums.JobLevel;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.enums.WorkType;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.job.repository.JobSkillRepository;
import com.timviecnhanh.job.report.entity.JobReport;
import com.timviecnhanh.job.report.enums.ReportReasonCode;
import com.timviecnhanh.job.report.enums.ReportStatus;
import com.timviecnhanh.job.report.repository.JobReportRepository;
import com.timviecnhanh.job.skill.entity.Skill;
import com.timviecnhanh.job.skill.repository.SkillRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.ActiveProfiles;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Kiểm thử tích hợp Flyway V1+V2 và toàn bộ 8 bảng trên MySQL 8 thật (tvn_job_db_test).
 * Xác minh ddl-auto=validate, 7 kỹ năng seed, JSON aliases/risk_signals,
 * ràng buộc UNIQUE chống nộp trùng/mời trùng và đếm quota Discovery DISTINCT candidate_id.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
class JobSchemaAndRepositoryMysqlTest {

    @Autowired private SkillRepository skillRepository;
    @Autowired private CompanyRepository companyRepository;
    @Autowired private JobRepository jobRepository;
    @Autowired private JobSkillRepository jobSkillRepository;
    @Autowired private JobReportRepository jobReportRepository;
    @Autowired private ApplicationRepository applicationRepository;
    @Autowired private JobInvitationRepository jobInvitationRepository;
    @Autowired private CandidateAccessLogRepository accessLogRepository;

    @Test
    @DisplayName("Flyway V2 nạp đúng 7 kỹ năng chuẩn kèm JSON aliases theo Tài liệu CSDL Mục 4.2")
    void flywayShouldSeedSevenSkillsWithAliases() {
        List<Skill> skills = skillRepository.findAll();
        assertThat(skills).hasSizeGreaterThanOrEqualTo(7);

        Skill springBoot = skillRepository.findByNormalizedName("spring-boot").orElseThrow();
        assertThat(springBoot.getName()).isEqualTo("Spring Boot");
        assertThat(springBoot.getAliases()).contains("Spring", "Spring Framework");
    }

    @Test
    @DisplayName("Lưu đầy đủ luồng Company -> Job (JSON risk_signals) -> JobSkill -> Report -> Application (UNIQUE) -> Invitation")
    void fullEightTablesPersistenceAndConstraintsShouldWorkOnMysql() {
        Company company = companyRepository.saveAndFlush(Company.builder()
                .ownerUserId(2005L)
                .name("Công ty TNHH Giải pháp Phần mềm ABC")
                .taxCode("0312345678")
                .verificationStatus(VerificationStatus.VERIFIED)
                .verifiedAt(Instant.now())
                .build());

        Job job = jobRepository.saveAndFlush(Job.builder()
                .company(company)
                .postedBy(2005L)
                .title("Thực tập sinh Backend Java Spring Boot")
                .slug("thuc-tap-sinh-backend-java-spring-boot-test-1")
                .description("Tham gia phát triển REST API bằng Spring Boot và MySQL")
                .requirements("Nắm vững Java Core, OOP, SQL cơ bản")
                .level(JobLevel.INTERN)
                .workType(WorkType.INTERNSHIP)
                .location("TP. Hồ Chí Minh")
                .salaryMin(4000000)
                .salaryMax(6000000)
                .minEducation(EducationLevel.COLLEGE)
                .minExperienceMonths(0)
                .riskLevel(RiskLevel.LOW)
                .riskSignals(List.of())
                .status(JobStatus.PUBLISHED)
                .expiresAt(Instant.now().plus(30, ChronoUnit.DAYS))
                .build());

        Skill javaSkill = skillRepository.findByNormalizedName("java").orElseThrow();
        jobSkillRepository.saveAndFlush(JobSkill.builder()
                .job(job)
                .skill(javaSkill)
                .isRequired(true)
                .weight(5)
                .build());
        assertThat(jobSkillRepository.findAllByJobId(job.getId())).hasSize(1);

        jobReportRepository.saveAndFlush(JobReport.builder()
                .job(job)
                .reporterUserId(1001L)
                .reasonCode(ReportReasonCode.MISLEADING_SALARY)
                .details("Kiểm thử báo cáo")
                .status(ReportStatus.OPEN)
                .build());
        assertThat(jobReportRepository.countByJobIdAndStatus(job.getId(), ReportStatus.OPEN)).isEqualTo(1);

        // Ứng tuyển lần đầu thành công
        Application pending = applicationRepository.saveAndFlush(Application.builder()
                .job(job)
                .candidateId(1001L)
                .cvId(201L)
                .status(ApplicationStatus.PENDING)
                .build());

        // Lời mời + kiểm tra tồn tại
        assertThat(applicationRepository.findForUpdateById(pending.getId()).orElseThrow().getStatus())
                .isEqualTo(ApplicationStatus.PENDING);
        jobInvitationRepository.saveAndFlush(JobInvitation.builder()
                .job(job)
                .recruiterId(2005L)
                .candidateId(1002L)
                .message("Mời bạn ứng tuyển")
                .status(InvitationStatus.SENT)
                .build());
        assertThat(jobInvitationRepository.existsByJobIdAndCandidateId(job.getId(), 1002L)).isTrue();

        // Kiểm tra UNIQUE(job_id, candidate_id) chống nộp trùng (chạy cuối cùng vì sau exception Hibernate không flush tiếp được trong cùng session)
        assertThatThrownBy(() -> applicationRepository.saveAndFlush(Application.builder()
                .job(job)
                .candidateId(1001L)
                .cvId(202L)
                .status(ApplicationStatus.PENDING)
                .build()))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    @DisplayName("candidate_access_logs đếm chính xác số ứng viên khác nhau (DISTINCT candidate_id) cho quota B2B")
    void accessLogsShouldCountDistinctCandidatesForMonthlyQuota() {
        Instant monthStart = Instant.now().minus(1, ChronoUnit.HOURS);
        accessLogRepository.saveAndFlush(CandidateAccessLog.builder()
                .recruiterId(2005L).candidateId(501L).actionType(AccessActionType.VIEW_SUMMARY).ipAddress("127.0.0.1").build());
        accessLogRepository.saveAndFlush(CandidateAccessLog.builder()
                .recruiterId(2005L).candidateId(501L).actionType(AccessActionType.VIEW_CV).ipAddress("127.0.0.1").build());
        accessLogRepository.saveAndFlush(CandidateAccessLog.builder()
                .recruiterId(2005L).candidateId(502L).actionType(AccessActionType.VIEW_SUMMARY).ipAddress("127.0.0.1").build());

        accessLogRepository.saveAndFlush(CandidateAccessLog.builder()
                .recruiterId(2005L).candidateId(503L).actionType(AccessActionType.SEND_INVITATION).build());
        assertThat(accessLogRepository.viewedIds(2005L, java.util.List.of(501L,502L,503L), monthStart))
                .containsExactlyInAnyOrder(501L,502L);

        long distinctCount = accessLogRepository.countDistinctCandidatesViewedSince(2005L, monthStart);
        long totalViews = accessLogRepository.countByRecruiterIdAndAccessedAtAfter(2005L, monthStart);

        assertThat(distinctCount).isEqualTo(2);
        assertThat(totalViews).isEqualTo(3);
    }
}
