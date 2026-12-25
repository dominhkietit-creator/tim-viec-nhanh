package com.timviecnhanh.job.job.risk;

import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.report.enums.ReportStatus;
import com.timviecnhanh.job.report.repository.JobReportRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Bộ máy tổng hợp chỉ báo rủi ro minh bạch cho tin tuyển dụng (FR-05 / Mục 05 THAY_DOI_SO_VOI_TAI_LIEU).
 * <p>
 * Ngưỡng phân loại:
 * <ul>
 *     <li>0–1 điểm: {@link RiskLevel#LOW}</li>
 *     <li>2–3 điểm: {@link RiskLevel#NEEDS_VERIFICATION}</li>
 *     <li>>= 4 điểm: {@link RiskLevel#HIGH_CAUTION}</li>
 * </ul>
 * Lưu ý: Hệ thống chỉ đưa ra tín hiệu cần kiểm chứng, tuyệt đối KHÔNG kết luận tin là lừa đảo.
 */
@Component
@RequiredArgsConstructor
public class JobRiskEvaluator {

    private final List<JobRiskRule> rules;
    private final JobReportRepository jobReportRepository;
    private final JobRepository jobRepository;

    /**
     * Đánh giá mức độ rủi ro từ ngữ cảnh cho trước (thuần logic, dễ kiểm thử đơn vị).
     */
    public JobRiskAssessment evaluate(JobRiskContext context) {
        Map<String, Integer> scoreByGroup = new LinkedHashMap<>();
        List<String> signals = new ArrayList<>();
        List<RiskFinding> details = new ArrayList<>();

        for (JobRiskRule rule : rules) {
            var findingOpt = rule.evaluate(context);
            if (findingOpt.isPresent()) {
                RiskFinding finding = findingOpt.get();
                scoreByGroup.merge(scoringGroup(finding), finding.score(), Math::max);
                signals.add(finding.signalMessage());
                details.add(finding);
            }
        }

        details.sort(java.util.Comparator
                .comparingInt((RiskFinding f) -> severityRank(f.severity())).reversed()
                .thenComparing(RiskFinding::signalCode));

        int totalScore = scoreByGroup.values().stream().mapToInt(Integer::intValue).sum();
        RiskLevel level = classify(totalScore);
        return new JobRiskAssessment(level, signals, totalScore, List.copyOf(details));
    }

    private int severityRank(String severity) {
        if ("HIGH".equalsIgnoreCase(severity)) return 3;
        if ("MEDIUM".equalsIgnoreCase(severity)) return 2;
        return 1;
    }

    private String scoringGroup(RiskFinding finding) {
        return switch (finding.signalCode()) {
            case "FINANCIAL_REQUEST", "SUSPICIOUS_TASK_SCHEME" -> "FINANCIAL_SCHEME";
            default -> finding.signalCode();
        };
    }

    /**
     * Tính toán và gán trực tiếp {@code riskLevel} & {@code riskSignals} lên Entity {@link Job}.
     */
    public void applyRiskAssessment(Job job) {
        JobRiskAssessment assessment = assessCurrent(job);
        job.setRiskLevel(assessment.riskLevel());
        job.setRiskSignals(new ArrayList<>(assessment.riskSignals()));
    }

    public JobRiskAssessment assessCurrent(Job job) {
        long openReports = (job.getId() == null)
                ? 0L
                : jobReportRepository.countByJobIdAndStatus(job.getId(), ReportStatus.OPEN);
        return evaluate(new JobRiskContext(job, job.getCompany(), openReports));
    }

    /**
     * Tính lại chỉ báo rủi ro cho toàn bộ tin tuyển dụng của một công ty
     * (gọi khi Admin duyệt/từ chối xác minh hoặc công ty cập nhật MST/website).
     */
    public void recalculateForCompany(Long companyId) {
        List<Job> companyJobs = jobRepository.findAllByCompanyId(companyId);
        if (companyJobs.isEmpty()) {
            return;
        }
        for (Job job : companyJobs) {
            applyRiskAssessment(job);
        }
        jobRepository.saveAll(companyJobs);
    }

    private RiskLevel classify(int totalScore) {
        if (totalScore >= 4) {
            return RiskLevel.HIGH_CAUTION;
        }
        if (totalScore >= 2) {
            return RiskLevel.NEEDS_VERIFICATION;
        }
        return RiskLevel.LOW;
    }
}
