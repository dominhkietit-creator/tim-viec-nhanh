package com.timviecnhanh.job.persistence;

import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.entity.ApplicationHistory;
import com.timviecnhanh.job.application.entity.ApplicationInterview;
import com.timviecnhanh.job.application.entity.ApplicationOffer;
import com.timviecnhanh.job.application.enums.ApplicationRecruitmentStage;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.enums.InterviewStatus;
import com.timviecnhanh.job.application.enums.OfferStatus;
import com.timviecnhanh.job.application.repository.ApplicationInterviewRepository;
import com.timviecnhanh.job.application.repository.ApplicationHistoryRepository;
import com.timviecnhanh.job.application.repository.ApplicationOfferRepository;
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
import com.timviecnhanh.job.job.dto.response.AdminJobSummaryResponse;
import com.timviecnhanh.job.job.dto.request.JobSearchCriteria;
import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.entity.JobSkill;
import com.timviecnhanh.job.job.enums.EducationLevel;
import com.timviecnhanh.job.job.enums.JobLevel;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.enums.WorkType;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.job.repository.JobSkillRepository;
import com.timviecnhanh.job.job.mapper.JobMapper;
import com.timviecnhanh.job.job.service.impl.JobQueryServiceImpl;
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
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.test.context.ActiveProfiles;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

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
    @Autowired private ApplicationHistoryRepository applicationHistoryRepository;
    @Autowired private ApplicationInterviewRepository interviewRepository;
    @Autowired private ApplicationOfferRepository offerRepository;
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

    @Test
    @DisplayName("Admin summary counts all statuses and separates active and expired published jobs")
    void adminJobSummaryUsesGlobalStatusCountsRatherThanPageSize() {
        Instant now = Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        AdminJobSummaryResponse before = jobRepository.getAdminJobSummary(now);
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        Company company = companyRepository.saveAndFlush(Company.builder()
                .ownerUserId(980001L)
                .name("Summary fixture " + suffix)
                .taxCode("SUM-" + suffix)
                .verificationStatus(VerificationStatus.VERIFIED)
                .build());

        List<Job> fixtureJobs = List.of(
                summaryJob(company, suffix, "draft", JobStatus.DRAFT, null, null),
                summaryJob(company, suffix, "pending", JobStatus.PENDING_REVIEW, null, null),
                summaryJob(company, suffix, "published-active", JobStatus.PUBLISHED, now.plusSeconds(60), null),
                summaryJob(company, suffix, "published-expired", JobStatus.PUBLISHED, now.minusSeconds(1), null),
                summaryJob(company, suffix, "hidden", JobStatus.HIDDEN, null, "HIDDEN"),
                summaryJob(company, suffix, "rejected", JobStatus.HIDDEN, null, "REJECTED"),
                summaryJob(company, suffix, "closed", JobStatus.CLOSED, null, null));
        jobRepository.saveAllAndFlush(fixtureJobs);

        AdminJobSummaryResponse after = jobRepository.getAdminJobSummary(now);

        assertThat(after.totalJobs() - before.totalJobs()).isEqualTo(7L);
        assertThat(after.draftJobs() - before.draftJobs()).isEqualTo(1L);
        assertThat(after.pendingReviewJobs() - before.pendingReviewJobs()).isEqualTo(1L);
        assertThat(after.publishedJobs() - before.publishedJobs()).isEqualTo(2L);
        assertThat(after.activePublishedJobs() - before.activePublishedJobs()).isEqualTo(1L);
        assertThat(after.expiredJobs() - before.expiredJobs()).isEqualTo(1L);
        assertThat(after.hiddenJobs() - before.hiddenJobs()).isEqualTo(1L);
        assertThat(after.rejectedJobs() - before.rejectedJobs()).isEqualTo(1L);
        assertThat(after.closedJobs() - before.closedJobs()).isEqualTo(1L);
        assertThat(after.asOf()).isEqualTo(now);
    }

    @Test
    @DisplayName("Interview calendar and offer aggregate are scoped by recruiter owner and persist WITHDRAWN")
    void calendarAndOfferSummaryQueriesAreTenantScoped() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        Company companyA = companyRepository.saveAndFlush(Company.builder()
                .ownerUserId(981001L).name("Calendar QA A " + suffix).taxCode("CAL-" + suffix)
                .verificationStatus(VerificationStatus.VERIFIED).build());
        Company companyB = companyRepository.saveAndFlush(Company.builder()
                .ownerUserId(981002L).name("Calendar QA B " + suffix).taxCode("OFR-" + suffix)
                .verificationStatus(VerificationStatus.VERIFIED).build());
        Job jobA = saveWorkflowJob(companyA, suffix, "a");
        Job jobB = saveWorkflowJob(companyB, suffix, "b");
        Application appA = applicationRepository.saveAndFlush(workflowApplication(jobA, 983001L));
        Application appB = applicationRepository.saveAndFlush(workflowApplication(jobB, 983002L));

        Instant from = Instant.now().minus(1, ChronoUnit.DAYS);
        Instant to = Instant.now().plus(30, ChronoUnit.DAYS);
        ApplicationInterview interviewA = saveInterview(appA, Instant.now().plus(2, ChronoUnit.DAYS));
        saveInterview(appB, Instant.now().plus(2, ChronoUnit.DAYS));
        saveOffer(appA, OfferStatus.WITHDRAWN);
        saveOffer(appB, OfferStatus.SENT);

        var calendar = interviewRepository.findForRecruiterCalendar(
                981001L, from, to, null, null, PageRequest.of(0, 20));
        var offers = offerRepository.findForRecruiter(
                981001L, null, null, null, null, "Calendar QA",
                PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "createdAt")));
        var counts = offerRepository.countByStatusForRecruiter(981001L, null, null, null);

        assertThat(calendar.getContent()).extracting(ApplicationInterview::getId)
                .containsExactly(interviewA.getId());
        assertThat(offers.getContent()).extracting(ApplicationOffer::getStatus)
                .containsExactly(OfferStatus.WITHDRAWN);
        assertThat(counts).anySatisfy(count -> {
            assertThat(count.getStatus()).isEqualTo(OfferStatus.WITHDRAWN);
            assertThat(count.getCount()).isEqualTo(1L);
        });
        assertThat(offerRepository.findForRecruiter(
                981002L, null, null, null, null, null, PageRequest.of(0, 20)).getTotalElements())
                .isEqualTo(1L);
    }

    @Test
    @DisplayName("Public company search returns only companies with active published jobs")
    void publicCompanySearchExcludesHiddenAndExpiredJobs() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        Company activeCompany = publicCompany("Public Directory QA active " + suffix, suffix + "A");
        Company expiredCompany = publicCompany("Public Directory QA expired " + suffix, suffix + "B");
        Company hiddenCompany = publicCompany("Public Directory QA hidden " + suffix, suffix + "C");
        Instant now = Instant.now();

        jobRepository.saveAllAndFlush(List.of(
                summaryJob(activeCompany, suffix, "public-active", JobStatus.PUBLISHED,
                        now.plus(1, ChronoUnit.DAYS), null),
                summaryJob(expiredCompany, suffix, "public-expired", JobStatus.PUBLISHED,
                        now.minus(1, ChronoUnit.DAYS), null),
                summaryJob(hiddenCompany, suffix, "public-hidden", JobStatus.HIDDEN, null, null),
                summaryJob(activeCompany, suffix, "detail-expired", JobStatus.PUBLISHED,
                        now.minus(1, ChronoUnit.DAYS), null),
                summaryJob(activeCompany, suffix, "detail-hidden", JobStatus.HIDDEN, null, null)));

        var result = companyRepository.searchPublicCompanies(
                "Public Directory QA", "Software", JobStatus.PUBLISHED, now, PageRequest.of(0, 20));

        assertThat(result.getContent()).extracting(Company::getId).containsExactly(activeCompany.getId());

        var activeJobs = jobRepository.findActivePublishedByCompanyId(
                activeCompany.getId(), now, PageRequest.of(0, 20));
        assertThat(activeJobs.getContent()).extracting(Job::getSlug)
                .containsExactly("summary-" + suffix + "-public-active");
    }

    @Test
    @DisplayName("Public job search filters candidate criteria and excludes expired jobs")
    void publicJobSearchAppliesCandidateFilters() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        Company matchCompany = publicCompany("Candidate Search QA match " + suffix, suffix + "D");
        Company otherCompany = publicCompany("Candidate Search QA other " + suffix, suffix + "E");
        Instant now = Instant.now();
        Job matchingJob = searchableJob(matchCompany, suffix, "matching", "Software",
                WorkType.HYBRID, 15_000_000, 25_000_000, 12, now.minus(5, ChronoUnit.DAYS),
                now.plus(5, ChronoUnit.DAYS));
        Job nonMatchingJob = searchableJob(otherCompany, suffix, "other", "Finance",
                WorkType.REMOTE, 35_000_000, 45_000_000, 48, now.minus(5, ChronoUnit.DAYS),
                now.plus(5, ChronoUnit.DAYS));
        Job expiredJob = searchableJob(matchCompany, suffix, "expired", "Software",
                WorkType.HYBRID, 15_000_000, 25_000_000, 12, now.minus(5, ChronoUnit.DAYS),
                now.minus(1, ChronoUnit.DAYS));
        jobRepository.saveAllAndFlush(List.of(matchingJob, nonMatchingJob, expiredJob));

        JobQueryServiceImpl query = new JobQueryServiceImpl(
                jobRepository,
                jobSkillRepository,
                new JobMapper());
        var result = query.searchPublishedJobs(JobSearchCriteria.builder()
                .industry("software")
                .location("Ho Chi Minh")
                .workType(WorkType.HYBRID)
                .salaryMin(20_000_000)
                .salaryMax(30_000_000)
                .experienceMinMonths(6)
                .experienceMaxMonths(24)
                .postedWithinDays(30)
                .page(0)
                .size(20)
                .build());

        assertThat(result.getContent()).extracting(JobResponse::slug).containsExactly(matchingJob.getSlug());
    }

    @Test
    @DisplayName("Candidate history excludes recruiter-private workflow events and foreign applications")
    void candidateHistoryReturnsOnlyPublicLegacyStatusTransitions() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        Company company = publicCompany("Candidate History QA " + suffix, suffix + "F");
        Job job = saveWorkflowJob(company, suffix, "history");
        Application application = applicationRepository.saveAndFlush(Application.builder()
                .job(job)
                .candidateId(984001L)
                .cvId(984101L)
                .status(ApplicationStatus.REVIEWED)
                .recruitmentStage(ApplicationRecruitmentStage.SCREENING)
                .build());
        Instant now = Instant.now();
        applicationHistoryRepository.saveAllAndFlush(List.of(
                new ApplicationHistory(application, "APPLIED", null, "PENDING", null, "APPLIED",
                        984001L, "CANDIDATE", "private reason", null, null, now.minusSeconds(30)),
                new ApplicationHistory(application, "STATUS_CHANGED", "PENDING", "REVIEWED",
                        "APPLIED", "SCREENING", 2005L, "RECRUITER", "private recruiter reason",
                        null, null, now.minusSeconds(20)),
                new ApplicationHistory(application, "INTERNAL_NOTE_ADDED", "REVIEWED", "REVIEWED",
                        "SCREENING", "SCREENING", 2005L, "RECRUITER", "PRIVATE-NOTE-MARKER",
                        null, null, now.minusSeconds(10)),
                new ApplicationHistory(application, "OFFER_WITHDRAWN", "OFFERED", "OFFERED",
                        "OFFERED", "INTERVIEWING", 2005L, "RECRUITER", "PRIVATE-WITHDRAWAL-REASON",
                        "OFFER", 50L, now),
                new ApplicationHistory(application, "WITHDRAWN", "REVIEWED", "WITHDRAWN",
                        "SCREENING", "WITHDRAWN", 984001L, "CANDIDATE", "candidate withdrawal",
                        null, null, now.plusSeconds(10))));

        var visible = applicationHistoryRepository.findCandidateVisibleStatusHistory(
                application.getId(), 984001L, PageRequest.of(0, 20));
        var foreign = applicationHistoryRepository.findCandidateVisibleStatusHistory(
                application.getId(), 984002L, PageRequest.of(0, 20));

        assertThat(visible.getContent()).extracting(ApplicationHistory::getAction)
                .containsExactly("WITHDRAWN", "OFFER_WITHDRAWN", "STATUS_CHANGED", "APPLIED");
        assertThat(visible.getContent()).noneMatch(history ->
                "PRIVATE-NOTE-MARKER".equals(history.getReason()));
        assertThat(foreign.getContent()).isEmpty();
    }

    private Company publicCompany(String name, String taxSuffix) {
        long ownerUserId = 985000L + Math.abs((long) taxSuffix.hashCode());
        return companyRepository.saveAndFlush(Company.builder()
                .ownerUserId(ownerUserId)
                .name(name)
                .taxCode("PUB-" + taxSuffix)
                .industry("Software")
                .address("Ho Chi Minh City")
                .verificationStatus(VerificationStatus.VERIFIED)
                .build());
    }

    private Job searchableJob(
            Company company, String suffix, String label, String industry, WorkType workType,
            int salaryMin, int salaryMax, int minExperience, Instant publishedAt, Instant expiresAt) {
        return Job.builder()
                .company(company)
                .postedBy(company.getOwnerUserId())
                .title("Search QA " + label + " " + suffix)
                .slug("search-qa-" + label + "-" + suffix)
                .description("QA fixture")
                .requirements("QA fixture")
                .level(JobLevel.JUNIOR)
                .workType(workType)
                .location("Ho Chi Minh City")
                .industry(industry)
                .salaryMin(salaryMin)
                .salaryMax(salaryMax)
                .salaryNegotiable(false)
                .minEducation(EducationLevel.NONE)
                .minExperienceMonths(minExperience)
                .riskLevel(RiskLevel.LOW)
                .riskSignals(List.of())
                .version(1)
                .headcount(1)
                .status(JobStatus.PUBLISHED)
                .publishedAt(publishedAt)
                .expiresAt(expiresAt)
                .build();
    }

    private Job saveWorkflowJob(Company company, String suffix, String label) {
        return jobRepository.saveAndFlush(Job.builder()
                .company(company)
                .postedBy(company.getOwnerUserId())
                .title("Calendar QA " + label + " " + suffix)
                .slug("calendar-qa-" + label + "-" + suffix)
                .description("QA fixture only")
                .requirements("QA fixture only")
                .level(JobLevel.JUNIOR)
                .workType(WorkType.FULL_TIME)
                .location("Ho Chi Minh City")
                .salaryNegotiable(false)
                .minEducation(EducationLevel.NONE)
                .minExperienceMonths(0)
                .riskLevel(RiskLevel.LOW)
                .riskSignals(List.of())
                .version(1)
                .headcount(1)
                .status(JobStatus.PUBLISHED)
                .expiresAt(Instant.now().plus(30, ChronoUnit.DAYS))
                .build());
    }

    private Application workflowApplication(Job job, Long candidateId) {
        return Application.builder()
                .job(job)
                .candidateId(candidateId)
                .cvId(candidateId + 100_000)
                .status(ApplicationStatus.INTERVIEWING)
                .recruitmentStage(ApplicationRecruitmentStage.INTERVIEWING)
                .build();
    }

    private ApplicationInterview saveInterview(Application application, Instant scheduledAt) {
        ApplicationInterview interview = new ApplicationInterview();
        interview.setApplication(application);
        interview.setRoundName("Vòng kỹ thuật");
        interview.setScheduledAt(scheduledAt);
        interview.setTimeZone("Asia/Ho_Chi_Minh");
        interview.setDurationMinutes(60);
        interview.setLocation("Văn phòng QA");
        interview.setCreatedByUserId(application.getJob().getPostedBy());
        interview.setStatus(InterviewStatus.SCHEDULED);
        return interviewRepository.saveAndFlush(interview);
    }

    private ApplicationOffer saveOffer(Application application, OfferStatus status) {
        ApplicationOffer offer = new ApplicationOffer();
        offer.setApplication(application);
        offer.setCreatedByUserId(application.getJob().getPostedBy());
        offer.setCurrency("VND");
        offer.setStatus(status);
        return offerRepository.saveAndFlush(offer);
    }

    private Job summaryJob(Company company, String suffix, String label, JobStatus status,
            Instant expiresAt, String moderationAction) {
        return Job.builder()
                .company(company)
                .postedBy(company.getOwnerUserId())
                .title("Summary " + label)
                .slug("summary-" + suffix + "-" + label)
                .description("Summary fixture")
                .requirements("Summary fixture")
                .level(JobLevel.INTERN)
                .workType(WorkType.FULL_TIME)
                .location("Ho Chi Minh City")
                .salaryNegotiable(false)
                .minEducation(EducationLevel.NONE)
                .minExperienceMonths(0)
                .riskLevel(RiskLevel.LOW)
                .riskSignals(List.of())
                .version(1)
                .headcount(1)
                .status(status)
                .expiresAt(expiresAt)
                .moderationAction(moderationAction)
                .build();
    }
}
