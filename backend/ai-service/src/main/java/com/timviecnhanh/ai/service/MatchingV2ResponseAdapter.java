package com.timviecnhanh.ai.service;

import java.util.List;

/**
 * Adapter chuyển đổi kết quả MatchingEngineV2.DetailedResult sang DTO an toàn cho API V2 tương lai.
 * Không chứa raw CV text, email, SĐT, địa chỉ hay thuộc tính nhạy cảm.
 */
public final class MatchingV2ResponseAdapter {

    public record MatchV2Response(
            Long cvId,
            Integer cvVersion,
            Long jobId,
            Integer jobVersion,
            String jobTitle,
            Double overallScore,
            MatchingEngineV2.ScoreBreakdown scoreBreakdown,
            List<String> matchedSkills,
            List<String> missingSkills,
            List<String> matchedRequiredSkills,
            List<String> missingRequiredSkills,
            List<String> matchedPreferredSkills,
            List<String> missingPreferredSkills,
            List<MatchingEngineV2.RelatedSkillHint> relatedSkills,
            ExperienceMatcher.DetailedResult experienceMatch,
            Integer experienceGapMonths,
            MatchingEngineV2.DataCompleteness dataCompleteness,
            List<MatchingEngineV2.Explanation> explanations,
            List<String> limitations,
            List<String> recommendations,
            String engineType,
            String engineVersion,
            String taxonomyVersion
    ) {}

    public MatchV2Response adapt(
            Long cvId,
            Integer cvVersion,
            Long jobId,
            Integer jobVersion,
            String jobTitle,
            MatchingEngineV2.DetailedResult detailed
    ) {
        var c = detailed.core();
        return new MatchV2Response(
                cvId, cvVersion, jobId, jobVersion, jobTitle,
                c.overallScore(),
                detailed.scoreBreakdown(),
                c.matchedSkills(),
                c.missingSkills(),
                c.matchedRequiredSkills(),
                c.missingRequiredSkills(),
                c.matchedPreferredSkills(),
                c.missingPreferredSkills(),
                detailed.relatedSkills(),
                detailed.experienceMatch(),
                c.experienceGapMonths(),
                c.dataCompleteness(),
                c.explanations(),
                detailed.limitations(),
                c.recommendations(),
                c.engineType(),
                c.engineVersion(),
                detailed.taxonomyVersion()
        );
    }
}
