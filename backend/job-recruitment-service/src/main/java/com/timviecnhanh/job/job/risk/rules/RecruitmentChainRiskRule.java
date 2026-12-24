package com.timviecnhanh.job.job.risk.rules;

import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.JobRiskRule;
import com.timviecnhanh.job.job.risk.RiskFinding;
import com.timviecnhanh.job.job.risk.VietnameseRiskText;
import org.springframework.stereotype.Component;

import java.util.Optional;
import java.util.regex.Pattern;

@Component
public class RecruitmentChainRiskRule implements JobRiskRule {
    private static final Pattern CHAIN=Pattern.compile(
            "\\b(?:tuyen them thanh vien|gia tri thu nhap chinh la hoa hong tu nguoi gioi thieu|"
            +"nhan hoa hong khi gioi thieu nguoi moi|lam nhiem vu gioi thieu thanh vien|"
            +"thu nhap phu thuoc gioi thieu thanh vien|moi thanh vien moi|"
            +"hoa hong moi nguoi|nguon thu chinh)\\b");

    @Override
    public Optional<RiskFinding> evaluate(JobRiskContext context) {
        if(context.job()==null) return Optional.empty();
        String text=VietnameseRiskText.normalize(String.join(" ",
                context.job().getDescription()==null?"":context.job().getDescription(),
                context.job().getRequirements()==null?"":context.job().getRequirements()));
        if(VietnameseRiskText.positiveRequest(text,CHAIN))
            return Optional.of(new RiskFinding(3,
                    "Nguồn thu chính có dấu hiệu phụ thuộc tuyển thêm thành viên hoặc hoa hồng giới thiệu.",
                    "RECRUITMENT_CHAIN","RECRUITMENT_CHAIN"));
        return Optional.empty();
    }
}
