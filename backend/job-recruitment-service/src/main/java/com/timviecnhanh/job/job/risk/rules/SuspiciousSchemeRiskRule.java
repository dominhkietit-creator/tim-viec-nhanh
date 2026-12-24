package com.timviecnhanh.job.job.risk.rules;

import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.JobRiskRule;
import com.timviecnhanh.job.job.risk.RiskFinding;
import com.timviecnhanh.job.job.risk.VietnameseRiskText;
import org.springframework.stereotype.Component;

import java.util.Optional;
import java.util.regex.Pattern;

@Component
public class SuspiciousSchemeRiskRule implements JobRiskRule {
    private static final Pattern SCHEME=Pattern.compile(
            "\\b(?:nap tien truoc|hoan tien theo cap|thu nhap phu thuoc nap them tien|"
            +"loi nhuan dam bao|cam ket loi nhuan|thu nhap khung|"
            +"loi nhuan khong gioi han|nap tien de mo cap|mua khoa dao tao)\\b");

    @Override
    public Optional<RiskFinding> evaluate(JobRiskContext context) {
        if(context.job()==null) return Optional.empty();
        String text=VietnameseRiskText.normalize(String.join(" ",
                context.job().getTitle()==null?"":context.job().getTitle(),
                context.job().getDescription()==null?"":context.job().getDescription(),
                context.job().getRequirements()==null?"":context.job().getRequirements(),
                context.job().getBenefits()==null?"":context.job().getBenefits()));
        if(VietnameseRiskText.positiveRequest(text,SCHEME))
            return Optional.of(new RiskFinding(4,
                    "Tin có dấu hiệu nghiệp vụ nạp tiền, hoàn tiền theo cấp hoặc cam kết thu nhập bất thường.",
                    "SUSPICIOUS_TASK_SCHEME","SUSPICIOUS_TASK_SCHEME"));
        return Optional.empty();
    }
}
