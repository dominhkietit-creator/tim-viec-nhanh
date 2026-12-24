package com.timviecnhanh.job.job.risk.rules;

import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.JobRiskRule;
import com.timviecnhanh.job.job.risk.RiskFinding;
import com.timviecnhanh.job.job.risk.VietnameseRiskText;
import java.util.Optional;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

/** Adds a review signal only when independent weak context indicators occur together. */
@Component
public class WeakContextCombinationRiskRule implements JobRiskRule {
    private static final Pattern INCOMPLETE_DETAILS = Pattern.compile(
            "\\b(?:mo ta ngan|chua neu nhiem vu|thieu trach nhiem|chua ro cong viec|"
            +"cong viec se trao doi sau|trao doi them khi phong van|chua co dia chi|"
            +"thieu thong tin doanh nghiep|chua neu don vi|phap nhan chua duoc neu)\\b");
    private static final Pattern UNCLEAR_TERMS = Pattern.compile(
            "\\b(?:luong thoa thuan|thu nhap cao|viec nhe|hoa hong chua ro|"
            +"thuong theo doanh so|thoi gian linh hoat|muc thu nhap toi da)\\b");
    private static final Pattern INFORMAL_CHANNEL = Pattern.compile(
            "(?:@gmail\\.com|@yahoo\\.com|@hotmail\\.com|\\bzalo\\b|\\btelegram\\b|"
            +"\\bwhatsapp\\b|\\bfacebook\\b)");
    private static final Pattern MISSING_COMPANY_DETAILS = Pattern.compile(
            "\\b(?:thieu mst|thieu ma so thue|thieu website|website chua co|"
            +"chua co website|chua co dia chi|chua neu ten phap nhan|"
            +"chua neu don vi|thieu thong tin doanh nghiep|chua duoc xac minh)\\b");

    @Override
    public Optional<RiskFinding> evaluate(JobRiskContext context) {
        if (context.job() == null) return Optional.empty();
        String description = nullToEmpty(context.job().getDescription());
        String text = VietnameseRiskText.normalize(String.join(" ",
                nullToEmpty(context.job().getTitle()), description,
                nullToEmpty(context.job().getRequirements()), nullToEmpty(context.job().getBenefits())));

        boolean incompleteDetails = description.strip().length() < 80
                || INCOMPLETE_DETAILS.matcher(text).find();
        boolean unclearTerms = UNCLEAR_TERMS.matcher(text).find();
        boolean informalChannel = INFORMAL_CHANNEL.matcher(text).find();
        boolean entityCompanyGap = context.company() == null
                || context.company().getVerificationStatus() != VerificationStatus.VERIFIED
                || blank(context.company().getTaxCode())
                || blank(context.company().getWebsite());
        boolean companyGap = entityCompanyGap || MISSING_COMPANY_DETAILS.matcher(text).find();

        int independentWeakSignals = (incompleteDetails ? 1 : 0)
                + (unclearTerms ? 1 : 0) + (informalChannel ? 1 : 0) + (companyGap ? 1 : 0);
        if (independentWeakSignals < 2) return Optional.empty();

        // Chỉ giảm điểm về 1 khi entity công ty thực sự đã kích hoạt rule xác minh doanh nghiệp riêng (tránh cộng trùng).
        int score = entityCompanyGap ? 1 : 2;
        return Optional.of(new RiskFinding(score,
                "Có nhiều dấu hiệu thông tin yếu cần đối chiếu; chưa phải kết luận vi phạm.",
                "WEAK_CONTEXT_COMBINATION", "JOB_QUALITY"));
    }

    private String nullToEmpty(String value) { return value == null ? "" : value; }
    private boolean blank(String value) { return value == null || value.isBlank(); }
}
