package com.timviecnhanh.job.job.risk.rules;

import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.JobRiskRule;
import com.timviecnhanh.job.job.risk.RiskFinding;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Locale;
import java.util.Optional;

/**
 * Quy tắc 4 (+4 điểm -> HIGH_CAUTION): Nội dung có đề cập từ khóa thu phí hoặc đặt cọc (FR-05).
 */
@Component
public class FeeRequestKeywordRiskRule implements JobRiskRule {

    private static final List<String> FEE_KEYWORDS = List.of(
            "đặt cọc", "đóng phí", "thu phí", "tiền đồng phục",
            "nộp tiền", "phí hồ sơ", "chuyển khoản trước", "phí đào tạo trước"
    );

    @Override
    public Optional<RiskFinding> evaluate(JobRiskContext context) {
        if (context.job() == null) {
            return Optional.empty();
        }
        String combined = (nullSafe(context.job().getDescription()) + " "
                + nullSafe(context.job().getRequirements()) + " "
                + nullSafe(context.job().getBenefits())).toLowerCase(Locale.ROOT);

        for (String keyword : FEE_KEYWORDS) {
            if (combined.contains(keyword)) {
                return Optional.of(new RiskFinding(
                        4,
                        "Nội dung có đề cập đến khoản phí hoặc đặt cọc; ứng viên cần thận trọng kiểm chứng trước khi ứng tuyển."));
            }
        }
        return Optional.empty();
    }

    private String nullSafe(String s) {
        return s == null ? "" : s;
    }
}
