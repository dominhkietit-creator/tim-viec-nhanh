package com.timviecnhanh.job.dashboard.dto.response;

import java.time.Instant;
import java.util.List;

public record RecruiterDashboardResponse(
        JobSummary jobs,
        ApplicationSummary applications,
        List<TrendPoint> applicationTrend,
        List<FunnelPoint> funnel,
        List<JobEffectiveness> jobEffectiveness,
        List<InterviewItem> interviewCandidates,
        List<ActivityItem> recentActivities,
        List<AlertItem> alerts,
        List<InsightItem> insights,
        ComparisonSummary comparison,
        String pipelineMode,
        Instant from,
        Instant to
) {
    public record JobSummary(
            long total,
            long active,
            long pendingReview,
            long rejected,
            long expired,
            long draft,
            long closed
    ) {}

    public record ApplicationSummary(
            long total,
            long newApplications,
            long screening,
            long interviewing,
            long offered,
            long hired,
            long rejected
    ) {}

    public record TrendPoint(String date, long applications, long previousApplications) {}
    public record FunnelPoint(String stage, long count) {}

    public record JobEffectiveness(
            Long jobId,
            String title,
            String status,
            long applications,
            long screening,
            long interviewing,
            long offered,
            long hired,
            long rejected,
            double offerRate
    ) {}

    public record InterviewItem(
            Long applicationId,
            Long candidateId,
            Long jobId,
            String jobTitle,
            Instant statusUpdatedAt,
            String scheduleStatus
    ) {}

    public record ActivityItem(
            String type,
            String title,
            String description,
            Instant occurredAt
    ) {}

    public record AlertItem(
            String type,
            String tone,
            String priority,
            String title,
            String description,
            Long jobId,
            Long count,
            String actionLabel,
            String href
    ) {}

    public record InsightItem(
            String source,
            String title,
            String explanation,
            String evidence,
            String actionLabel,
            String href
    ) {}

    public record ComparisonSummary(
            CurrentPrevious applications,
            CurrentPrevious newApplications
    ) {
        public record CurrentPrevious(
                long current,
                long previous,
                double growthRate,
                String trend
        ) {}
    }
}
