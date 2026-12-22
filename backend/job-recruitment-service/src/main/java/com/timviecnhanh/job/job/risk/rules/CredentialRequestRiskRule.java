package com.timviecnhanh.job.job.risk.rules;

import com.timviecnhanh.job.job.risk.*;
import org.springframework.stereotype.Component;
import java.text.Normalizer;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;

@Component
public class CredentialRequestRiskRule implements JobRiskRule {
    private static final Pattern REQUEST = Pattern.compile(
            "\\b(?:gui|cung cap|chia se|doc|chuyen|nop) (?:cho (?:hr|nhan su|nha tuyen dung) )?"
            + "(?:lai )?(?:ma )?(?:otp|mat khau|ma pin|cvv)\\b");
    private static final Pattern DENIAL = Pattern.compile(
            "\\b(?:khong|dung|cam|tranh|tuyet doi khong)(?: (?:bao gio|yeu cau|bat buoc|can|nen|duoc|ung vien|phai|ban)){0,5} $");

    @Override
    public Optional<RiskFinding> evaluate(JobRiskContext context) {
        var job = context.job();
        if (job == null) return Optional.empty();
        for (String value : new String[]{job.getTitle(), job.getDescription(), job.getRequirements(), job.getBenefits()}) {
            if (value == null) continue;
            String text = Normalizer.normalize(value, Normalizer.Form.NFD).toLowerCase(Locale.ROOT)
                    .replace('đ','d').replaceAll("\\p{M}+", "").replaceAll("(?U)\\s+", " ");
            var request = REQUEST.matcher(text);
            while (request.find()) {
                String prefix = text.substring(Math.max(0, request.start() - 100), request.start());
                if (!DENIAL.matcher(prefix).find()) {
                    return Optional.of(new RiskFinding(4,
                            "Tin có dấu hiệu yêu cầu cung cấp thông tin bảo mật. Không chia sẻ OTP, mật khẩu, PIN hoặc CVV với nhà tuyển dụng."));
                }
            }
        }
        return Optional.empty();
    }
}
