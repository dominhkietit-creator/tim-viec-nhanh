package com.timviecnhanh.job.job.risk.rules;

import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.JobRiskRule;
import com.timviecnhanh.job.job.risk.RiskFinding;
import org.springframework.stereotype.Component;

import java.util.Optional;

@Component
public class JobDescriptionQualityRiskRule implements JobRiskRule {
    @Override
    public Optional<RiskFinding> evaluate(JobRiskContext context) {
        if(context.job()==null) return Optional.empty();
        String title=context.job().getTitle()==null?"":context.job().getTitle().strip();
        String description=context.job().getDescription()==null?"":context.job().getDescription().strip();
        String requirements=context.job().getRequirements()==null?"":context.job().getRequirements().strip();
        if(!title.isBlank() && description.length()<20 && requirements.length()<20)
            return Optional.of(new RiskFinding(1,
                    "Mô tả tin thiếu trách nhiệm, yêu cầu hoặc thông tin công việc cơ bản.",
                    "JOB_DESCRIPTION_QUALITY","JOB_DESCRIPTION_QUALITY"));
        return Optional.empty();
    }
}
