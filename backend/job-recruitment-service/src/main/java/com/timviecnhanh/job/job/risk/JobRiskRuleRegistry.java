package com.timviecnhanh.job.job.risk;

import com.timviecnhanh.job.job.risk.rules.CredentialRequestRiskRule;
import com.timviecnhanh.job.job.risk.rules.FeeRequestKeywordRiskRule;
import com.timviecnhanh.job.job.risk.rules.JobDescriptionQualityRiskRule;
import com.timviecnhanh.job.job.risk.rules.MissingTaxCodeRiskRule;
import com.timviecnhanh.job.job.risk.rules.MissingVerificationLinkRiskRule;
import com.timviecnhanh.job.job.risk.rules.MultipleOpenReportsRiskRule;
import com.timviecnhanh.job.job.risk.rules.PersonalEmailContactRiskRule;
import com.timviecnhanh.job.job.risk.rules.RecruitmentChainRiskRule;
import com.timviecnhanh.job.job.risk.rules.SuspiciousSchemeRiskRule;
import com.timviecnhanh.job.job.risk.rules.UnusualInternSalaryRiskRule;
import com.timviecnhanh.job.job.risk.rules.UnverifiedCompanyRiskRule;
import com.timviecnhanh.job.job.risk.rules.WeakContextCombinationRiskRule;
import java.util.List;

/**
 * Nguồn chân lý duy nhất cho danh sách rule sản xuất của JobRiskEvaluator.
 * Được kiểm chứng tự động bởi JobRiskBenchmarkParityTest chống lệch giữa production và benchmark.
 */
public final class JobRiskRuleRegistry {
    public static final String EVALUATOR_VERSION = "job-risk-rules-v2";

    private JobRiskRuleRegistry() {}

    public static List<JobRiskRule> productionRules() {
        return List.of(
                new UnverifiedCompanyRiskRule(),
                new MissingTaxCodeRiskRule(),
                new MissingVerificationLinkRiskRule(),
                new FeeRequestKeywordRiskRule(),
                new CredentialRequestRiskRule(),
                new PersonalEmailContactRiskRule(),
                new UnusualInternSalaryRiskRule(),
                new MultipleOpenReportsRiskRule(),
                new SuspiciousSchemeRiskRule(),
                new RecruitmentChainRiskRule(),
                new JobDescriptionQualityRiskRule(),
                new WeakContextCombinationRiskRule()
        );
    }

    /** Snapshot 11-rule legacy trước khi có WeakContextCombinationRiskRule (chỉ dùng để so sánh baseline). */
    public static List<JobRiskRule> legacyElevenRules() {
        return List.of(
                new UnverifiedCompanyRiskRule(),
                new MissingTaxCodeRiskRule(),
                new MissingVerificationLinkRiskRule(),
                new FeeRequestKeywordRiskRule(),
                new CredentialRequestRiskRule(),
                new PersonalEmailContactRiskRule(),
                new UnusualInternSalaryRiskRule(),
                new MultipleOpenReportsRiskRule(),
                new SuspiciousSchemeRiskRule(),
                new RecruitmentChainRiskRule(),
                new JobDescriptionQualityRiskRule()
        );
    }
}
