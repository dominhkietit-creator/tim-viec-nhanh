package com.timviecnhanh.job.job.risk.rules;

import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.JobRiskRule;
import com.timviecnhanh.job.job.risk.RiskFinding;
import com.timviecnhanh.job.job.risk.VietnameseRiskText;
import org.springframework.stereotype.Component;

import java.util.regex.Pattern;
import java.util.Optional;

/**
 * Quy tắc 4 (+4 điểm -> HIGH_CAUTION): Nội dung có đề cập từ khóa thu phí hoặc đặt cọc (FR-05).
 */
@Component
public class FeeRequestKeywordRiskRule implements JobRiskRule {

    private static final Pattern FEE = Pattern.compile(
            "\\b(?:dat coc|dong phi|thu phi|nop tien|nop phi|phi ho so|phi xu ly|"
            +"phi dao tao|phi tuyen dung|phi xet tuyen|le phi|phi giu cho|phi giu suat|"
            +"chuyen tien|chuyen khoan truoc|chuyen khoan tien|chuyen khoan phi|"
            +"chuyen khoan giu cho|chuyen khoan giu suat|gui tien dat cho|"
            +"mua tai lieu|mua thiet bi|nap tien)\\b");
    private static final Pattern WARNING_ONLY = Pattern.compile(
            "^(?:neu co nguoi|neu ai|neu bat ky ai|neu mot nguoi|"
            +"hay bao cao|bao cao ngay|thong bao den ung vien|canh bao ung vien)\\b");

    @Override
    public Optional<RiskFinding> evaluate(JobRiskContext context) {
        var job = context.job();
        if (job == null) return Optional.empty();
        String[] values = {job.getTitle(), job.getDescription(), job.getRequirements(), job.getBenefits()};
        String[] labels = {"Tiêu đề", "Mô tả", "Yêu cầu", "Quyền lợi"};
        for (int i = 0; i < values.length; i++) {
            if (values[i] == null) continue;
            String text = VietnameseRiskText.normalize(values[i]);
            if (hasActionableRequest(text))
                return Optional.of(new RiskFinding(4, labels[i]
                        + " đề cập đến khoản phí, đặt cọc hoặc yêu cầu nạp/mua tài sản trước làm việc.",
                        "FINANCIAL_REQUEST","FINANCIAL_REQUEST"));
        }
        return Optional.empty();
    }

    private boolean hasActionableRequest(String text) {
        for (String clause : VietnameseRiskText.clauses(text)) {
            if (WARNING_ONLY.matcher(clause).find()) continue;
            if (VietnameseRiskText.positiveRequest(clause, FEE)) return true;
        }
        return false;
    }
}
