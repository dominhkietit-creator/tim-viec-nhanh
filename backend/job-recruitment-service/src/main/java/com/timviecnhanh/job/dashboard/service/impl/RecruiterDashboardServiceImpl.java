package com.timviecnhanh.job.dashboard.service.impl;

import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.entity.ApplicationHistory;
import com.timviecnhanh.job.application.entity.ApplicationInterview;
import com.timviecnhanh.job.application.enums.ApplicationRecruitmentStage;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.enums.InterviewStatus;
import com.timviecnhanh.job.application.repository.ApplicationHistoryRepository;
import com.timviecnhanh.job.application.repository.ApplicationInterviewRepository;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.dashboard.dto.response.RecruiterDashboardResponse;
import com.timviecnhanh.job.dashboard.dto.response.RecruiterDashboardResponse.*;
import com.timviecnhanh.job.dashboard.service.RecruiterDashboardService;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.repository.JobRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.PageRequest;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class RecruiterDashboardServiceImpl implements RecruiterDashboardService {
    private final CompanyRepository companyRepository;
    private final JobRepository jobRepository;
    private final ApplicationRepository applicationRepository;
    private final ApplicationHistoryRepository historyRepository;
    private final ApplicationInterviewRepository interviewRepository;

    @Override
    @Transactional(readOnly = true)
    public RecruiterDashboardResponse getDashboard(Long recruiterUserId, Long jobId, String from, String to) {
        Company company = companyRepository.findByOwnerUserId(recruiterUserId)
                .orElseThrow(() -> new BusinessException(ErrorCode.COMPANY_NOT_FOUND,
                        "Vui lòng khai báo hồ sơ doanh nghiệp trước khi xem bảng điều khiển"));

        Instant toInstant = parseToInstant(to, Instant.now());
        Instant fromInstant = parseFromInstant(from, toInstant.minus(29, ChronoUnit.DAYS));
        if (fromInstant.isAfter(toInstant)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Khoảng thời gian bắt đầu không được lớn hơn khoảng thời gian kết thúc");
        }
        long rangeDays = ChronoUnit.DAYS.between(
                LocalDate.ofInstant(fromInstant, ZoneOffset.UTC),
                LocalDate.ofInstant(toInstant, ZoneOffset.UTC)) + 1;
        if (rangeDays > 366) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Khoảng thời gian báo cáo không được vượt quá 365 ngày");
        }

        List<Job> companyJobs = jobRepository.findAllByCompanyIdOrderByUpdatedAtDesc(company.getId());
        List<Job> allJobs;
        if (jobId != null) {
            boolean belongsToCompany = companyJobs.stream().anyMatch(job -> job.getId().equals(jobId));
            if (!belongsToCompany) {
                throw new BusinessException(ErrorCode.FORBIDDEN,
                        "Bạn không có quyền xem thống kê của tin tuyển dụng này");
            }
            allJobs = companyJobs.stream().filter(job -> job.getId().equals(jobId)).toList();
        } else {
            allJobs = companyJobs;
        }

        final List<Application> allApplications =
                applicationRepository.findAllForRecruiterDashboardPeriod(
                        recruiterUserId, jobId, fromInstant, toInstant.plusMillis(1));

        Instant previousFrom = fromInstant.minus(rangeDays, ChronoUnit.DAYS);
        Instant previousTo = fromInstant.minusMillis(1);
        final List<Application> previousApplications =
                applicationRepository.findAllForRecruiterDashboardPeriod(
                        recruiterUserId, jobId, previousFrom, previousTo.plusMillis(1));

        Instant now = Instant.now();
        long active = allJobs.stream().filter(job -> job.getStatus() == JobStatus.PUBLISHED
                && (job.getExpiresAt() == null || job.getExpiresAt().isAfter(now))).count();
        long pending = allJobs.stream().filter(job -> job.getStatus() == JobStatus.PENDING_REVIEW).count();
        long rejected = allJobs.stream().filter(job -> job.getStatus() == JobStatus.HIDDEN).count();
        long expired = allJobs.stream().filter(job -> job.getStatus() == JobStatus.PUBLISHED
                && job.getExpiresAt() != null && !job.getExpiresAt().isAfter(now)).count();
        long draft = allJobs.stream().filter(job -> job.getStatus() == JobStatus.DRAFT).count();
        long closed = allJobs.stream().filter(job -> job.getStatus() == JobStatus.CLOSED).count();

        long newApplications = allApplications.stream()
                .filter(application -> stageOf(application) == ApplicationRecruitmentStage.APPLIED).count();
        long screening = allApplications.stream()
                .filter(application -> stageOf(application) == ApplicationRecruitmentStage.SCREENING
                        || stageOf(application) == ApplicationRecruitmentStage.SHORTLISTED).count();
        long interviewing = allApplications.stream()
                .filter(application -> stageOf(application) == ApplicationRecruitmentStage.INTERVIEWING).count();
        long offered = allApplications.stream()
                .filter(application -> isOfferedStage(stageOf(application))).count();
        long hired = allApplications.stream()
                .filter(application -> stageOf(application) == ApplicationRecruitmentStage.HIRED).count();
        long rejectedApplications = allApplications.stream()
                .filter(application -> stageOf(application) == ApplicationRecruitmentStage.REJECTED).count();

        JobSummary jobSummary = new JobSummary(allJobs.size(), active, pending, rejected, expired, draft, closed);
        ApplicationSummary applicationSummary = new ApplicationSummary(
                allApplications.size(), newApplications, screening, interviewing, offered, hired, rejectedApplications);

        List<TrendPoint> trend = buildTrend(allApplications, previousApplications, fromInstant, toInstant);
        List<FunnelPoint> funnel = List.of(
                new FunnelPoint("Tổng hồ sơ", allApplications.size()),
                new FunnelPoint("Đang sàng lọc", screening),
                new FunnelPoint("Phỏng vấn", interviewing),
                new FunnelPoint("Đã gửi Offer", offered),
                new FunnelPoint("Đã nhận Offer", allApplications.stream()
                        .filter(application -> stageOf(application) == ApplicationRecruitmentStage.OFFER_ACCEPTED
                                || stageOf(application) == ApplicationRecruitmentStage.HIRED).count()),
                new FunnelPoint("Đã tuyển", hired));

        List<JobEffectiveness> effectiveness = allJobs.stream().map(job -> {
            List<Application> jobApplications = allApplications.stream()
                    .filter(application -> application.getJob().getId().equals(job.getId())).toList();
            long jobScreening = jobApplications.stream()
                    .filter(application -> stageOf(application) == ApplicationRecruitmentStage.SCREENING
                            || stageOf(application) == ApplicationRecruitmentStage.SHORTLISTED).count();
            long jobInterviewing = jobApplications.stream()
                    .filter(application -> stageOf(application) == ApplicationRecruitmentStage.INTERVIEWING).count();
            long jobOffered = jobApplications.stream()
                    .filter(application -> isOfferedStage(stageOf(application))).count();
            long jobHired = jobApplications.stream()
                    .filter(application -> stageOf(application) == ApplicationRecruitmentStage.HIRED).count();
            long jobRejected = jobApplications.stream()
                    .filter(application -> stageOf(application) == ApplicationRecruitmentStage.REJECTED).count();
            double offerRate = jobApplications.isEmpty() ? 0 :
                    Math.round(jobOffered * 1000.0 / jobApplications.size()) / 10.0;
            return new JobEffectiveness(job.getId(), job.getTitle(), job.getStatus().name(),
                    jobApplications.size(), jobScreening, jobInterviewing, jobOffered, jobHired, jobRejected, offerRate);
        }).sorted(Comparator.comparingLong(JobEffectiveness::applications).reversed()).limit(8).toList();

        Instant upcomingFrom = Instant.now();
        List<InterviewItem> interviewCandidates = interviewRepository.findUpcomingForRecruiter(
                        recruiterUserId, InterviewStatus.SCHEDULED, upcomingFrom,
                        upcomingFrom.plus(30, ChronoUnit.DAYS), jobId, PageRequest.of(0, 10))
                .stream()
                .map(interview -> new InterviewItem(
                        interview.getApplication().getId(),
                        interview.getApplication().getCandidateId(),
                        interview.getApplication().getJob().getId(),
                        interview.getApplication().getJob().getTitle(),
                        interview.getScheduledAt(),
                        interview.getRoundName()))
                .toList();

        List<ActivityItem> recentActivities = buildRecentActivities(allJobs, allApplications, allJobs);
        List<AlertItem> alerts = buildAlerts(allJobs, allApplications, now);
        List<InsightItem> insights = buildInsights(allJobs, allApplications);
        ComparisonSummary comparison = buildComparison(allApplications, previousApplications);

        return new RecruiterDashboardResponse(jobSummary, applicationSummary, trend, funnel, effectiveness,
                interviewCandidates, recentActivities, alerts, insights, comparison,
                "CURRENT_PIPELINE", fromInstant, toInstant);
    }

    private List<TrendPoint> buildTrend(List<Application> applications, List<Application> previousApplications,
                                        Instant from, Instant to) {
        LocalDate start = LocalDate.ofInstant(from, ZoneOffset.UTC);
        LocalDate end = LocalDate.ofInstant(to, ZoneOffset.UTC);
        Map<LocalDate, Long> values = new LinkedHashMap<>();
        for (LocalDate day = start; !day.isAfter(end); day = day.plusDays(1)) values.put(day, 0L);
        for (Application application : applications) {
            LocalDate day = LocalDate.ofInstant(application.getAppliedAt(), ZoneOffset.UTC);
            if (values.containsKey(day)) values.put(day, values.get(day) + 1);
        }
        long rangeDays = ChronoUnit.DAYS.between(start, end) + 1;
        Map<LocalDate, Long> previousValues = new LinkedHashMap<>();
        for (LocalDate day = start.minusDays(rangeDays); !day.isBefore(start.minusDays(rangeDays))
                && day.isBefore(start); day = day.plusDays(1)) {
            previousValues.put(day.plusDays(rangeDays), 0L);
        }
        for (Application application : previousApplications) {
            LocalDate previousDay = LocalDate.ofInstant(application.getAppliedAt(), ZoneOffset.UTC);
            LocalDate alignedDay = previousDay.plusDays(rangeDays);
            if (values.containsKey(alignedDay)) {
                previousValues.put(alignedDay, previousValues.getOrDefault(alignedDay, 0L) + 1);
            }
        }
        return values.entrySet().stream()
                .map(entry -> new TrendPoint(entry.getKey().toString(), entry.getValue(),
                        previousValues.getOrDefault(entry.getKey(), 0L)))
                .toList();
    }

    private String activityTitle(String action) {
        return switch (action) {
            case "APPLIED" -> "Hồ sơ mới";
            case "STAGE_CHANGED", "STATUS_CHANGED" -> "Cập nhật giai đoạn";
            case "INTERVIEW_SCHEDULED" -> "Đã lên lịch phỏng vấn";
            case "INTERVIEW_COMPLETED" -> "Phỏng vấn hoàn tất";
            case "OFFER_SENT" -> "Đã gửi Offer";
            case "OFFER_ACCEPTANCE_RECORDED" -> "Ghi nhận chấp nhận Offer";
            case "HIRED_CONFIRMED" -> "Xác nhận đã tuyển";
            default -> action.replace('_', ' ').toLowerCase();
        };
    }

    private ApplicationRecruitmentStage stageOf(Application application) {
        return application.getRecruitmentStage() == null
                ? ApplicationRecruitmentStage.fromLegacy(
                        application.getStatus(), Boolean.TRUE.equals(application.getShortlisted()))
                : application.getRecruitmentStage();
    }

    private boolean isOfferedStage(ApplicationRecruitmentStage stage) {
        return stage == ApplicationRecruitmentStage.OFFERED
                || stage == ApplicationRecruitmentStage.OFFER_ACCEPTED
                || stage == ApplicationRecruitmentStage.OFFER_DECLINED
                || stage == ApplicationRecruitmentStage.OFFER_EXPIRED
                || stage == ApplicationRecruitmentStage.HIRED;
    }

    private List<ActivityItem> buildRecentActivities(
            List<Job> jobs, List<Application> applications, List<Job> companyJobs) {
        List<ActivityItem> result = new ArrayList<>();
        List<Long> jobIds = companyJobs.stream().map(Job::getId).toList();
        if (!jobIds.isEmpty()) {
            historyRepository.findRecentForJobs(jobIds, PageRequest.of(0, 12))
                    .getContent()
                    .forEach(history -> result.add(new ActivityItem(
                            "APPLICATION",
                            activityTitle(history.getAction()),
                            "Hồ sơ #" + history.getApplication().getId() + " · "
                                    + history.getApplication().getJob().getTitle(),
                            history.getOccurredAt())));
        }
        applications.stream()
                .sorted(Comparator.comparing(Application::getAppliedAt).reversed())
                .limit(6)
                .forEach(application -> result.add(new ActivityItem(
                        "APPLICATION",
                        "Hồ sơ mới",
                        "Ứng viên #" + application.getCandidateId() + " · " + application.getJob().getTitle(),
                        application.getAppliedAt())));
        jobs.stream().limit(4).forEach(job -> result.add(new ActivityItem(
                "JOB",
                "Cập nhật tin",
                job.getTitle() + " · " + job.getStatus().name(),
                job.getUpdatedAt() != null ? job.getUpdatedAt()
                        : (job.getCreatedAt() != null ? job.getCreatedAt() : Instant.EPOCH))));
        return result.stream()
                .sorted(Comparator.comparing(ActivityItem::occurredAt,
                        Comparator.nullsLast(Comparator.naturalOrder())).reversed())
                .limit(8)
                .toList();
    }

    private List<AlertItem> buildAlerts(List<Job> jobs, List<Application> applications, Instant now) {
        List<AlertItem> alerts = new ArrayList<>();
        long pendingJobs = jobs.stream().filter(job -> job.getStatus() == JobStatus.PENDING_REVIEW).count();
        if (pendingJobs > 0) {
            alerts.add(new AlertItem("PENDING_JOBS", "warning", "Nhắc nhở", "Tin đang chờ duyệt",
                    pendingJobs + " tin tuyển dụng đang chờ Quản trị viên xử lý", null, pendingJobs,
                    "Xem tin", "/recruiter/jobs"));
        }
        long expiredJobs = jobs.stream().filter(job -> job.getExpiresAt() != null
                && !job.getExpiresAt().isAfter(now)).count();
        if (expiredJobs > 0) {
            alerts.add(new AlertItem("EXPIRED_JOBS", "danger", "Cần xử lý ngay", "Tin đã hết hạn",
                    expiredJobs + " tin cần đóng, gia hạn hoặc tái đăng", null, expiredJobs,
                    "Quản lý tin", "/recruiter/jobs"));
        }
        long expiring = jobs.stream().filter(job -> job.getStatus() == JobStatus.PUBLISHED
                && job.getExpiresAt() != null
                && job.getExpiresAt().isAfter(now)
                && job.getExpiresAt().isBefore(now.plus(7, ChronoUnit.DAYS))).count();
        if (expiring > 0) {
            alerts.add(new AlertItem("EXPIRING_JOBS", "warning", "Quan trọng", "Tin sắp hết hạn",
                    expiring + " tin sẽ hết hạn trong 7 ngày tới", null, expiring,
                    "Xem tin", "/recruiter/jobs"));
        }
        long rejectedJobs = jobs.stream().filter(job -> job.getStatus() == JobStatus.HIDDEN).count();
        if (rejectedJobs > 0) {
            alerts.add(new AlertItem("REJECTED_JOBS", "danger", "Cần xử lý ngay", "Tin bị ẩn hoặc từ chối",
                    rejectedJobs + " tin cần xem lý do và chỉnh sửa", null, rejectedJobs,
                    "Kiểm tra tin", "/recruiter/jobs"));
        }
        long newApplications = applications.stream()
                .filter(application -> application.getStatus() == ApplicationStatus.PENDING).count();
        if (newApplications > 0) {
            alerts.add(new AlertItem("NEW_APPLICATIONS", "primary", "Cần xử lý ngay", "Hồ sơ mới cần sàng lọc",
                    newApplications + " hồ sơ đang chờ xem xét", null, newApplications,
                    "Sàng lọc hồ sơ", "/recruiter/applications"));
        }
        long staleApplications = applications.stream()
                .filter(application -> application.getStatus() == ApplicationStatus.PENDING
                        && application.getAppliedAt().isBefore(now.minus(3, ChronoUnit.DAYS))).count();
        if (staleApplications > 0) {
            alerts.add(new AlertItem("STALE_APPLICATIONS", "warning", "Quan trọng", "Hồ sơ tồn đọng",
                    staleApplications + " hồ sơ mới đã chờ quá 3 ngày", null, staleApplications,
                    "Xử lý hồ sơ", "/recruiter/applications"));
        }
        long interviewing = applications.stream()
                .filter(application -> application.getStatus() == ApplicationStatus.INTERVIEWING).count();
        if (interviewing > 0) {
            alerts.add(new AlertItem("INTERVIEWING", "info", "Thông tin", "Ứng viên đang phỏng vấn",
                    interviewing + " hồ sơ đang ở vòng phỏng vấn", null, interviewing,
                    "Xem hồ sơ", "/recruiter/applications"));
        }
        return alerts;
    }

    private List<InsightItem> buildInsights(List<Job> jobs, List<Application> applications) {
        List<InsightItem> insights = new ArrayList<>();
        long pending = applications.stream()
                .filter(application -> application.getStatus() == ApplicationStatus.PENDING).count();
        if (pending >= 5) {
            insights.add(new InsightItem("RULE_BASED",
                    "Có hồ sơ cần sàng lọc",
                    "Một lượng hồ sơ chưa xử lý có thể làm chậm vòng tuyển dụng.",
                    pending + " hồ sơ đang ở trạng thái PENDING",
                    "Mở danh sách hồ sơ", "/recruiter/applications"));
        }
        long staleJobs = jobs.stream()
                .filter(job -> job.getStatus() == JobStatus.PUBLISHED)
                .filter(job -> job.getCreatedAt() != null
                        && job.getCreatedAt().isBefore(Instant.now().minus(14, ChronoUnit.DAYS)))
                .filter(job -> applications.stream().noneMatch(application ->
                        application.getJob().getId().equals(job.getId())))
                .count();
        if (staleJobs > 0) {
            insights.add(new InsightItem("RULE_BASED",
                    "Tin đăng lâu nhưng chưa có hồ sơ",
                    "Nên kiểm tra mức lương, vị trí, mô tả hoặc kênh phân phối.",
                    staleJobs + " tin đang đăng đã hơn 14 ngày và chưa có hồ sơ",
                    "Kiểm tra tin", "/recruiter/jobs"));
        }
        long expiring = jobs.stream()
                .filter(job -> job.getStatus() == JobStatus.PUBLISHED)
                .filter(job -> job.getExpiresAt() != null)
                .filter(job -> job.getExpiresAt().isAfter(Instant.now())
                        && job.getExpiresAt().isBefore(Instant.now().plus(7, ChronoUnit.DAYS)))
                .count();
        if (expiring > 0) {
            insights.add(new InsightItem("SYSTEM",
                    "Tin sắp hết hạn",
                    "Có nguy cơ ngừng nhận hồ sơ trong một tuần tới.",
                    expiring + " tin còn hiệu lực dưới 7 ngày",
                    "Quản lý tin", "/recruiter/jobs"));
        }
        return insights;
    }

    private ComparisonSummary buildComparison(List<Application> current,
                                              List<Application> previous) {
        long currentCount = current.size();
        long previousCount = previous.size();
        long currentNew = current.stream()
                .filter(application -> stageOf(application) == ApplicationRecruitmentStage.APPLIED).count();
        long previousNew = previous.stream()
                .filter(application -> stageOf(application) == ApplicationRecruitmentStage.APPLIED).count();
        return new ComparisonSummary(
                toCurrentPrevious(currentCount, previousCount),
                toCurrentPrevious(currentNew, previousNew));
    }

    private ComparisonSummary.CurrentPrevious toCurrentPrevious(long current, long previous) {
        double growth = previous == 0 ? 0 : Math.round((current - previous) * 1000.0 / previous) / 10.0;
        String trend;
        if (current == previous) trend = "UNCHANGED";
        else if (previous == 0) trend = "NEW";
        else trend = growth > 0 ? "UP" : "DOWN";
        return new ComparisonSummary.CurrentPrevious(current, previous, growth, trend);
    }

    private Instant parseFromInstant(String value, Instant fallback) {
        if (value == null || value.isBlank()) return fallback;
        try {
            return LocalDate.parse(value).atStartOfDay(ZoneOffset.UTC).toInstant();
        } catch (Exception exception) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Khoảng thời gian bắt đầu không hợp lệ");
        }
    }

    private Instant parseToInstant(String value, Instant fallback) {
        if (value == null || value.isBlank()) return fallback;
        try {
            return LocalDate.parse(value).plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant().minusMillis(1);
        } catch (Exception exception) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Khoảng thời gian kết thúc không hợp lệ");
        }
    }
}
