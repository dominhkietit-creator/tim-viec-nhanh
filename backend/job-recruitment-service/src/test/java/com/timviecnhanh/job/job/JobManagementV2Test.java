package com.timviecnhanh.job.job;

import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.client.dto.SubscriptionQuotaDTO;
import com.timviecnhanh.job.client.feign.SubscriptionFeignClient;
import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.job.dto.request.AdminModerateJobRequest;
import com.timviecnhanh.job.job.dto.request.BulkCloseJobsRequest;
import com.timviecnhanh.job.job.dto.request.ExtendJobRequest;
import com.timviecnhanh.job.job.dto.request.JobSkillItemRequest;
import com.timviecnhanh.job.job.dto.request.UpsertJobRequest;
import com.timviecnhanh.job.job.dto.response.BulkCloseJobsResponse;
import com.timviecnhanh.job.job.dto.response.JobDetailWorkspaceResponse;
import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.entity.JobAuditLog;
import com.timviecnhanh.job.job.entity.JobSkill;
import com.timviecnhanh.job.job.entity.SalaryTier;
import com.timviecnhanh.job.job.enums.EducationLevel;
import com.timviecnhanh.job.job.enums.JobLevel;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.enums.WorkType;
import com.timviecnhanh.job.job.mapper.JobMapper;
import com.timviecnhanh.job.job.repository.JobAuditLogRepository;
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
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.locks.ReentrantLock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Bộ kiểm thử P0 cho Job Management V2:
 * vòng đời, sửa tin PUBLISHED -> PENDING_REVIEW, hạn mức gói & race condition, timeout an toàn,
 * khóa phiên bản (optimistic conflict), phân biệt từ chối/ẩn, audit log, bulk close và chống IDOR.
 */
@ExtendWith(MockitoExtension.class)
class JobManagementV2Test {

    @Mock private JobRepository jobRepository;
    @Mock private JobSkillRepository jobSkillRepository;
    @Mock private CompanyRepository companyRepository;
    @Mock private SkillRepository skillRepository;
    @Mock private JobRiskEvaluator jobRiskEvaluator;
    @Mock private SubscriptionFeignClient subscriptionFeignClient;
    @Mock private JobAuditLogRepository jobAuditLogRepository;
    @Mock private ApplicationRepository applicationRepository;

    private JobServiceImpl jobService;
    private Company company;

    @BeforeEach
    void setUp() {
        jobService = new JobServiceImpl(
                jobRepository, jobSkillRepository, companyRepository, skillRepository,
                jobRiskEvaluator, new JobMapper(),
                subscriptionFeignClient, jobAuditLogRepository, applicationRepository);
        company = Company.builder()
                .id(101L).ownerUserId(2005L).name("ABC Tech")
                .verificationStatus(VerificationStatus.VERIFIED).build();
    }

    private Job sampleJob(Long id, JobStatus status, Instant expiresAt) {
        return Job.builder()
                .id(id).company(company).postedBy(2005L)
                .title("Backend Java Developer").slug("backend-java-" + id)
                .description("Phát triển microservices").requirements("Thành thạo Java")
                .benefits("Lương tháng 13").level(JobLevel.JUNIOR).workType(WorkType.FULL_TIME)
                .location("TP.HCM").industry("CNTT").headcount(2)
                .salaryMin(15000000).salaryMax(25000000).salaryNegotiable(false)
                .minEducation(EducationLevel.BACHELOR).minExperienceMonths(12)
                .salaryTiers(new ArrayList<>(List.of(
                        new SalaryTier(JobLevel.JUNIOR, EducationLevel.BACHELOR, 12, 15000000, 25000000, "Java"))))
                .status(status).version(1).expiresAt(expiresAt)
                .build();
    }

    @Test
    @DisplayName("Chỉnh sửa nội dung quan trọng trên tin PUBLISHED chuyển tin về PENDING_REVIEW, tăng version và giữ nguyên jobId")
    void editingPublishedJobSubstantivelyMovesToPendingReview() {
        Job published = sampleJob(801L, JobStatus.PUBLISHED, Instant.now().plus(20, ChronoUnit.DAYS));
        when(jobRepository.findWithCompanyById(801L)).thenReturn(Optional.of(published));
        when(jobSkillRepository.findAllByJobId(801L)).thenReturn(List.of());
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));

        UpsertJobRequest req = new UpsertJobRequest(
                "Senior Backend Java Developer", "Mô tả mới", "Yêu cầu mới", "Phúc lợi mới",
                JobLevel.SENIOR, WorkType.FULL_TIME, "TP.HCM", 25000000, 40000000, false,
                EducationLevel.BACHELOR, 36, null, Instant.now().plus(30, ChronoUnit.DAYS),
                null, null, "CNTT", 3, 1);

        JobResponse updated = jobService.updateJob(2005L, 801L, req);

        assertThat(updated.id()).isEqualTo(801L);
        assertThat(updated.status()).isEqualTo(JobStatus.PENDING_REVIEW);
        assertThat(updated.version()).isEqualTo(2);
        verify(jobAuditLogRepository, atLeastOnce()).save(any(JobAuditLog.class));
    }

    @Test
    @DisplayName("Chặn ghi đè dữ liệu cũ (409 CONFLICT) khi expectedVersion không khớp phiên bản hiện tại")
    void staleUpdateRejectedWithConflict() {
        Job existing = sampleJob(801L, JobStatus.DRAFT, Instant.now().plus(20, ChronoUnit.DAYS));
        existing.setVersion(3);
        when(jobRepository.findWithCompanyById(801L)).thenReturn(Optional.of(existing));

        UpsertJobRequest staleReq = new UpsertJobRequest(
                "Title", "Desc", "Req", null, JobLevel.JUNIOR, WorkType.FULL_TIME, "TP.HCM",
                10000000, 15000000, false, EducationLevel.BACHELOR, 0, null, null,
                null, null, "CNTT", 1, 2);

        assertThatThrownBy(() -> jobService.updateJob(2005L, 801L, staleReq))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.CONFLICT);
    }

    @Test
    @DisplayName("Sao chép tin tạo bản nháp DRAFT mới với đầy đủ kỹ năng và khung lương")
    void duplicateJobCopiesSkillsAndSalaryTiersIntoDraft() {
        Job source = sampleJob(801L, JobStatus.PUBLISHED, Instant.now().plus(15, ChronoUnit.DAYS));
        Skill javaSkill = Skill.builder().id(1L).name("Java").normalizedName("java").category(SkillCategory.TECHNICAL).build();
        JobSkill js = JobSkill.builder().job(source).skill(javaSkill).isRequired(true).weight(5).build();

        when(jobRepository.findWithCompanyById(801L)).thenReturn(Optional.of(source));
        when(jobSkillRepository.findAllByJobId(801L)).thenReturn(List.of(js));
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> {
            Job j = inv.getArgument(0);
            if (j.getId() == null) j.setId(902L);
            return j;
        });
        when(jobSkillRepository.saveAll(anyList())).thenAnswer(inv -> inv.getArgument(0));

        JobResponse copy = jobService.duplicateJob(2005L, 801L);

        assertThat(copy.id()).isEqualTo(902L);
        assertThat(copy.status()).isEqualTo(JobStatus.DRAFT);
        assertThat(copy.title()).contains("(Bản sao)");
        assertThat(copy.version()).isEqualTo(1);
        assertThat(copy.skills()).hasSize(1);
        assertThat(copy.salaryTiers()).hasSize(1);
    }

    @Test
    @DisplayName("Gửi duyệt thành công khi còn hạn mức và bị chặn 403 JOB_POSTING_QUOTA_EXCEEDED khi hết hạn mức")
    void submitRespectsPlanQuota() {
        Job draft = sampleJob(801L, JobStatus.DRAFT, Instant.now().plus(20, ChronoUnit.DAYS));
        when(jobRepository.findWithCompanyById(801L)).thenReturn(Optional.of(draft));
        when(companyRepository.findForQuotaLockByOwnerUserId(2005L)).thenReturn(Optional.of(company));
        when(subscriptionFeignClient.getUserQuota(2005L, "RECRUITER"))
                .thenReturn(ApiResponse.ok(SubscriptionQuotaDTO.builder().activePaidPlan(false).maxActiveJobs(3).build()));
        when(jobRepository.countActiveQuotaJobs(eq(2005L), any())).thenReturn(3L);

        assertThatThrownBy(() -> jobService.submitJobForReview(2005L, 801L))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.JOB_POSTING_QUOTA_EXCEEDED);
        assertThat(draft.getStatus()).isEqualTo(JobStatus.DRAFT);

        when(jobRepository.countActiveQuotaJobs(eq(2005L), any())).thenReturn(2L);
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jobSkillRepository.findAllByJobId(801L)).thenReturn(List.of());

        JobResponse ok = jobService.submitJobForReview(2005L, 801L);
        assertThat(ok.status()).isEqualTo(JobStatus.PENDING_REVIEW);
    }

    @Test
    @DisplayName("Subscription Service timeout trả 503 UPSTREAM_SERVICE_UNAVAILABLE, không tự cấp gói trả phí và không báo sai hết hạn mức")
    void subscriptionTimeoutReturns503Safely() {
        Job draft = sampleJob(801L, JobStatus.DRAFT, Instant.now().plus(20, ChronoUnit.DAYS));
        when(jobRepository.findWithCompanyById(801L)).thenReturn(Optional.of(draft));
        when(companyRepository.findForQuotaLockByOwnerUserId(2005L)).thenReturn(Optional.of(company));
        when(subscriptionFeignClient.getUserQuota(2005L, "RECRUITER"))
                .thenThrow(new RuntimeException("Read timed out"));

        assertThatThrownBy(() -> jobService.submitJobForReview(2005L, 801L))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE);
        assertThat(draft.getStatus()).isEqualTo(JobStatus.DRAFT);
    }

    @Test
    @DisplayName("Gửi duyệt đồng thời khi chỉ còn 1 suất hạn mức: khóa doanh nghiệp đảm bảo chỉ 1 request thành công")
    void concurrentSubmitWithSingleRemainingQuotaAllowsOnlyOne() throws Exception {
        Job draft1 = sampleJob(801L, JobStatus.DRAFT, Instant.now().plus(20, ChronoUnit.DAYS));
        Job draft2 = sampleJob(802L, JobStatus.DRAFT, Instant.now().plus(20, ChronoUnit.DAYS));
        AtomicInteger activeCount = new AtomicInteger(2); // Gói miễn phí tối đa 3 -> còn 1 suất
        ReentrantLock dbLock = new ReentrantLock();

        when(jobRepository.findWithCompanyById(801L)).thenReturn(Optional.of(draft1));
        when(jobRepository.findWithCompanyById(802L)).thenReturn(Optional.of(draft2));
        when(companyRepository.findForQuotaLockByOwnerUserId(2005L)).thenAnswer(inv -> {
            dbLock.lock();
            return Optional.of(company);
        });
        when(subscriptionFeignClient.getUserQuota(2005L, "RECRUITER"))
                .thenReturn(ApiResponse.ok(SubscriptionQuotaDTO.builder().activePaidPlan(false).maxActiveJobs(3).build()));
        when(jobRepository.countActiveQuotaJobs(eq(2005L), any())).thenAnswer(inv -> (long) activeCount.get());
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> {
            activeCount.incrementAndGet();
            return inv.getArgument(0);
        });
        when(jobSkillRepository.findAllByJobId(any())).thenReturn(List.of());

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        try {
            Future<Boolean> f1 = pool.submit(() -> runWithLockRelease(ready, start, dbLock, () -> jobService.submitJobForReview(2005L, 801L)));
            Future<Boolean> f2 = pool.submit(() -> runWithLockRelease(ready, start, dbLock, () -> jobService.submitJobForReview(2005L, 802L)));
            ready.await();
            start.countDown();
            int successes = (f1.get() ? 1 : 0) + (f2.get() ? 1 : 0);
            assertThat(successes).isEqualTo(1);
            assertThat(activeCount.get()).isEqualTo(3);
        } finally {
            pool.shutdownNow();
        }
    }

    private boolean runWithLockRelease(CountDownLatch ready, CountDownLatch start, ReentrantLock lock, Runnable task) throws InterruptedException {
        ready.countDown();
        start.await();
        try {
            task.run();
            return true;
        } catch (BusinessException ex) {
            assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.JOB_POSTING_QUOTA_EXCEEDED);
            return false;
        } finally {
            if (lock.isHeldByCurrentThread()) lock.unlock();
        }
    }

    @Test
    @DisplayName("Admin từ chối (PENDING_REVIEW -> HIDDEN) ghi JOB_REJECTED; gửi duyệt lại xóa rejectionReason hiện tại nhưng giữ audit log")
    void rejectAndReopenPreservesAuditHistory() {
        Job pending = sampleJob(801L, JobStatus.PENDING_REVIEW, Instant.now().plus(20, ChronoUnit.DAYS));
        when(jobRepository.findWithCompanyById(801L)).thenReturn(Optional.of(pending));
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jobSkillRepository.findAllByJobId(801L)).thenReturn(List.of());

        JobResponse rejected = jobService.moderateJob(801L,
                new AdminModerateJobRequest(JobStatus.HIDDEN, "Thiếu thông tin lương rõ ràng"), 1L);
        assertThat(rejected.status()).isEqualTo(JobStatus.HIDDEN);
        assertThat(rejected.moderationAction()).isEqualTo("REJECTED");
        assertThat(rejected.rejectionReason()).isEqualTo("Thiếu thông tin lương rõ ràng");

        when(companyRepository.findForQuotaLockByOwnerUserId(2005L)).thenReturn(Optional.of(company));
        when(subscriptionFeignClient.getUserQuota(2005L, "RECRUITER"))
                .thenReturn(ApiResponse.ok(SubscriptionQuotaDTO.builder().activePaidPlan(true).maxActiveJobs(20).build()));
        when(jobRepository.countActiveQuotaJobs(eq(2005L), any())).thenReturn(0L);

        JobResponse reopened = jobService.reopenJob(2005L, 801L, new ExtendJobRequest(Instant.now().plus(30, ChronoUnit.DAYS)));
        assertThat(reopened.status()).isEqualTo(JobStatus.PENDING_REVIEW);
        assertThat(reopened.rejectionReason()).isNull();

        ArgumentCaptor<JobAuditLog> captor = ArgumentCaptor.forClass(JobAuditLog.class);
        verify(jobAuditLogRepository, atLeastOnce()).save(captor.capture());
        assertThat(captor.getAllValues())
                .anySatisfy(log -> {
                    assertThat(log.getAction()).isEqualTo("JOB_REJECTED");
                    assertThat(log.getReason()).isEqualTo("Thiếu thông tin lương rõ ràng");
                });
    }

    @Test
    @DisplayName("Gia hạn ngày quá khứ bị chặn 400; gia hạn tin không thuộc sở hữu bị chặn 403")
    void extendValidationAndOwnership() {
        Job published = sampleJob(801L, JobStatus.PUBLISHED, Instant.now().plus(10, ChronoUnit.DAYS));
        when(jobRepository.findWithCompanyById(801L)).thenReturn(Optional.of(published));

        assertThatThrownBy(() -> jobService.extendJob(2005L, 801L, new ExtendJobRequest(Instant.now().minus(1, ChronoUnit.DAYS))))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.VALIDATION_ERROR);

        assertThatThrownBy(() -> jobService.extendJob(9999L, 801L, new ExtendJobRequest(Instant.now().plus(30, ChronoUnit.DAYS))))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.FORBIDDEN);
    }

    @Test
    @DisplayName("Job Detail Workspace trả thống kê hồ sơ chuẩn (không tính OFFERED là HIRED) và chặn IDOR")
    void jobDetailWorkspaceReturnsStatsAndAuditAndBlocksIdor() {
        Job job = sampleJob(801L, JobStatus.PUBLISHED, Instant.now().plus(10, ChronoUnit.DAYS));
        when(jobRepository.findWithCompanyById(801L)).thenReturn(Optional.of(job));
        when(jobSkillRepository.findAllByJobId(801L)).thenReturn(List.of());
        when(applicationRepository.findAllByJobId(801L)).thenReturn(List.of(
                Application.builder().status(ApplicationStatus.PENDING).build(),
                Application.builder().status(ApplicationStatus.OFFERED).build(),
                Application.builder().status(ApplicationStatus.WITHDRAWN).build()
        ));
        when(jobAuditLogRepository.findTop50ByJobIdOrderByCreatedAtDescIdDesc(801L)).thenReturn(List.of(
                JobAuditLog.builder().id(1L).jobId(801L).actorUserId(2005L).actorRole("RECRUITER").action("JOB_CREATED").createdAt(Instant.now()).build()
        ));

        JobDetailWorkspaceResponse detail = jobService.getJobDetailForRecruiter(2005L, 801L);
        assertThat(detail.applicationStats().total()).isEqualTo(2);
        assertThat(detail.applicationStats().pending()).isEqualTo(1);
        assertThat(detail.applicationStats().offered()).isEqualTo(1);
        assertThat(detail.auditLogs()).hasSize(1);
        assertThat(detail.expired()).isFalse();

        assertThatThrownBy(() -> jobService.getJobDetailForRecruiter(9999L, 801L))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.FORBIDDEN);
    }

    @Test
    @DisplayName("Đóng tin hàng loạt kiểm tra quyền & trạng thái từng tin, bỏ qua tin không hợp lệ")
    void bulkCloseJobsChecksOwnershipAndStatePerItem() {
        Job ownedPublished = sampleJob(801L, JobStatus.PUBLISHED, Instant.now().plus(10, ChronoUnit.DAYS));
        Job ownedDraft = sampleJob(802L, JobStatus.DRAFT, Instant.now().plus(10, ChronoUnit.DAYS));
        Company otherCompany = Company.builder().id(202L).ownerUserId(9999L).name("Other").build();
        Job otherJob = Job.builder().id(803L).company(otherCompany).postedBy(9999L).status(JobStatus.PUBLISHED).build();

        when(jobRepository.findWithCompanyById(801L)).thenReturn(Optional.of(ownedPublished));
        when(jobRepository.findWithCompanyById(802L)).thenReturn(Optional.of(ownedDraft));
        when(jobRepository.findWithCompanyById(803L)).thenReturn(Optional.of(otherJob));
        when(jobRepository.save(any(Job.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jobSkillRepository.findAllByJobId(801L)).thenReturn(List.of());

        BulkCloseJobsResponse res = jobService.bulkCloseJobs(2005L, new BulkCloseJobsRequest(List.of(801L, 802L, 803L)));
        assertThat(res.updated()).hasSize(1);
        assertThat(res.updated().get(0).id()).isEqualTo(801L);
        assertThat(res.skipped()).hasSize(2);
    }

    @Test
    @DisplayName("Danh sách tin của Nhà tuyển dụng hỗ trợ phân trang, sắp xếp và lọc tin hết hạn ở backend")
    void listMyJobsSupportsPaginationSortAndExpiredFilter() {
        Job job = sampleJob(801L, JobStatus.PUBLISHED, Instant.now().minus(1, ChronoUnit.DAYS));
        when(jobRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(job)));
        when(jobSkillRepository.findAllByJobIdIn(List.of(801L))).thenReturn(List.of());

        var page = jobService.listMyJobs(2005L, JobStatus.PUBLISHED, true, "Java", "expiresSoon", 0, 10);
        assertThat(page.getContent()).hasSize(1);
        assertThat(page.getContent().get(0).id()).isEqualTo(801L);
    }
}
