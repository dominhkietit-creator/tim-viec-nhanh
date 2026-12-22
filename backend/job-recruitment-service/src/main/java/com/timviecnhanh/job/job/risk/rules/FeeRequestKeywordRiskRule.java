package com.timviecnhanh.job.job.risk.rules;

import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.JobRiskRule;
import com.timviecnhanh.job.job.risk.RiskFinding;
import org.springframework.stereotype.Component;

import java.text.Normalizer;
import java.util.regex.Pattern;
import java.util.Locale;
import java.util.Optional;

/**
 * Quy tắc 4 (+4 điểm -> HIGH_CAUTION): Nội dung có đề cập từ khóa thu phí hoặc đặt cọc (FR-05).
 */
@Component
public class FeeRequestKeywordRiskRule implements JobRiskRule {

    private static final Pattern FEE = Pattern.compile(
            "\\b(dat coc|dong phi|thu phi|tien dong phuc|nop tien|phi ho so|"
            + "chuyen khoan truoc|chuyen tien truoc|phi dao tao truoc|chuyen tien dat coc)\\b");
    // Only ignore a denial immediately preceding this occurrence.
    private static final Pattern DENIAL = Pattern.compile(
            "\\b(?:khong|tuyet doi khong|mien)(?: (?:he|co|can|phai|yeu cau|bat buoc|ung vien|nop|dong|tra)){0,5} $");

    @Override
    public Optional<RiskFinding> evaluate(JobRiskContext context) {
        var job = context.job();
        if (job == null) return Optional.empty();
        String[] values = {job.getTitle(), job.getDescription(), job.getRequirements(), job.getBenefits()};
        String[] labels = {"Tiêu đề", "Mô tả", "Yêu cầu", "Quyền lợi"};
        for (int i = 0; i < values.length; i++) {
            if (values[i] == null) continue;
            String text = Normalizer.normalize(values[i], Normalizer.Form.NFD)
                    .toLowerCase(Locale.ROOT).replace('đ', 'd')
                    .replaceAll("\\p{M}+", "").replaceAll("(?U)\\s+", " ");
            var matcher = FEE.matcher(text);
            while (matcher.find()) {
                if (DENIAL.matcher(text).region(0, matcher.start()).find()) continue;
                return Optional.of(new RiskFinding(4, labels[i]
                        + " đề cập đến khoản phí hoặc đặt cọc. Hãy xác minh với doanh nghiệp trước khi chuyển tiền."));
            }
        }
        return Optional.empty();
    }
}
