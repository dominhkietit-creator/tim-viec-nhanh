package com.timviecnhanh.ai.service;

import com.timviecnhanh.ai.api.Contracts.CvData;
import com.timviecnhanh.ai.api.Contracts.Extraction;
import com.timviecnhanh.ai.api.Contracts.JobData;
import com.timviecnhanh.ai.api.Contracts.Skill;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Isolated, explainable matching candidate. MatchingEngine remains the production default. */
public class MatchingEngineV2 {
    public static final String VERSION = "explainable-skills-experience-v2.1";

    public enum DataCompleteness { COMPLETE, PARTIAL, INSUFFICIENT }
    public record Explanation(String code, String source, String text) {}
    public record RelatedSkillHint(String missingSkill, List<String> relatedCvSkills) {}
    public record ScoreBreakdown(Double skillScore, Double experienceScore, double skillWeight, double experienceWeight) {}
    public record DetailedResult(
            Result core,
            ScoreBreakdown scoreBreakdown,
            List<RelatedSkillHint> relatedSkills,
            ExperienceMatcher.DetailedResult experienceMatch,
            List<String> limitations,
            String taxonomyVersion
    ) {}
    public record Result(
            Double overallScore,
            Double skillScore,
            Double experienceScore,
            List<String> matchedSkills,
            List<String> missingSkills,
            List<String> matchedRequiredSkills,
            List<String> missingRequiredSkills,
            List<String> matchedPreferredSkills,
            List<String> missingPreferredSkills,
            Integer experienceGapMonths,
            DataCompleteness dataCompleteness,
            List<Explanation> explanations,
            List<String> recommendations,
            String engineType,
            String engineVersion
    ) {}

    private final SkillNormalizer normalizer;
    private final ExperienceMatcher experienceMatcher;

    public MatchingEngineV2() {
        this(new SkillNormalizer(), new ExperienceMatcher());
    }

    MatchingEngineV2(SkillNormalizer normalizer, ExperienceMatcher experienceMatcher) {
        this.normalizer = normalizer;
        this.experienceMatcher = experienceMatcher;
    }

    public Result evaluate(CvData cv, Extraction extraction, JobData job, List<Skill> taxonomy) {
        Map<Long, Skill> byId = new HashMap<>();
        if (taxonomy != null) taxonomy.forEach(skill -> byId.putIfAbsent(skill.id(), skill));
        Map<String, String> displayNames = new LinkedHashMap<>();
        byId.values().forEach(skill -> displayNames.putIfAbsent(normalizer.key(skill.name()), skill.name()));

        List<String> cvNames = new ArrayList<>();
        if (extraction != null && extraction.skills() != null) {
            extraction.skills().stream().map(Skill::name).forEach(cvNames::add);
        }
        if (cv.skills() != null) cv.skills().stream().map(s -> s.skillName()).forEach(cvNames::add);
        Set<String> cvKeys = normalizer.normalizeAll(cvNames);

        List<String> required = names(job.requiredSkillIds(), byId);
        List<String> preferred = names(job.preferredSkillIds(), byId);
        boolean unresolvedJobSkills = containsUnknownId(job.requiredSkillIds(), byId)
                || containsUnknownId(job.preferredSkillIds(), byId);
        Set<String> requiredKeys = normalizer.normalizeAll(required);
        Set<String> preferredKeys = normalizer.normalizeAll(preferred);
        preferredKeys.removeAll(requiredKeys);

        List<String> matchedRequired = selected(requiredKeys, cvKeys, displayNames);
        List<String> missingRequired = difference(requiredKeys, cvKeys, displayNames);
        List<String> matchedPreferred = selected(preferredKeys, cvKeys, displayNames);
        List<String> missingPreferred = difference(preferredKeys, cvKeys, displayNames);
        List<String> matched = new ArrayList<>(matchedRequired);
        matched.addAll(matchedPreferred);
        List<String> missing = new ArrayList<>(missingRequired);
        missing.addAll(missingPreferred);

        boolean skillDataAvailable = !cvNames.isEmpty()
                || extraction != null && extraction.sections() != null && extraction.sections().contains("skills");
        boolean jobSkillDataKnown = job.requiredSkillIds() != null && job.preferredSkillIds() != null;
        boolean hasSkillRequirements = job.requiredSkillIds() != null || job.preferredSkillIds() != null;
        int skillWeight = requiredKeys.size() * 3 + preferredKeys.size();
        Double skillScore = !hasSkillRequirements || skillWeight == 0 || !skillDataAvailable || unresolvedJobSkills ? null
                : MatchingEngine.round(100.0 * (matchedRequired.size() * 3 + matchedPreferred.size()) / skillWeight);

        ExperienceMatcher.Result experience = experienceMatcher.evaluate(cv, job.minExperienceMonths());
        Double experienceScore = experience.score();
        boolean experienceApplicable = job.minExperienceMonths() != null && job.minExperienceMonths() > 0;
        boolean skillApplicable = skillWeight > 0 || unresolvedJobSkills;
        boolean allApplicableAvailable = jobSkillDataKnown && (!skillApplicable || skillScore != null)
                && (!experienceApplicable || experienceScore != null);
        boolean anyAvailable = skillScore != null || experienceScore != null;
        DataCompleteness completeness = !anyAvailable ? DataCompleteness.INSUFFICIENT
                : allApplicableAvailable ? DataCompleteness.COMPLETE : DataCompleteness.PARTIAL;

        Double overall;
        if (skillScore == null) overall = experienceScore;
        else if (experienceScore == null) overall = skillScore;
        else overall = MatchingEngine.round(skillScore * 0.8 + experienceScore * 0.2);
        List<Explanation> explanations = new ArrayList<>();
        if (skillScore != null) explanations.add(new Explanation("SKILL_SCORE", "CV skills + Job required/preferred skill IDs",
                "Đối chiếu tên kỹ năng theo alias chính xác; bắt buộc trọng số 3, ưu tiên trọng số 1; không dùng khớp chuỗi con."));
        else if (!jobSkillDataKnown) explanations.add(new Explanation("JOB_SKILL_DATA_MISSING", "Job required/preferred skill IDs",
                "Tin không cung cấp đủ hai danh sách required/preferred; không suy diễn danh sách kỹ năng."));
        else if (skillApplicable) explanations.add(new Explanation("SKILL_DATA_MISSING", "CV skill section / taxonomy",
                unresolvedJobSkills ? "Taxonomy không có đủ tên kỹ năng của JD; không tính điểm kỹ năng để tránh bỏ sót mẫu số."
                        : "Không có dữ liệu kỹ năng CV đủ rõ để chấm thành phần kỹ năng."));
        if (experienceScore != null) explanations.add(new Explanation("EXPERIENCE_SCORE", "CV totalExperienceMonths or dated experience entries",
                experience.explanation() + " Điểm tháng = min(100, tháng khai báo / tháng tối thiểu * 100)."));
        else if (experienceApplicable) explanations.add(new Explanation("EXPERIENCE_DATA_MISSING", "CV experience data",
                experience.explanation()));
        if (overall != null) explanations.add(new Explanation("OVERALL_SCORE", "Available component scores",
                skillScore != null && experienceScore != null ? "80% kỹ năng + 20% kinh nghiệm." : "Chỉ có một thành phần áp dụng và có dữ liệu; dùng điểm thành phần đó."));

        List<String> recommendations = new ArrayList<>();
        if (!missingRequired.isEmpty()) recommendations.add("Đối chiếu kỹ năng bắt buộc còn thiếu; chỉ bổ sung vào CV nếu có bằng chứng thực tế.");
        if (!missingPreferred.isEmpty()) recommendations.add("Kỹ năng ưu tiên chưa xuất hiện trong dữ liệu CV; không phải điều kiện bắt buộc.");
        if (experience.gapMonths() != null && experience.gapMonths() > 0)
            recommendations.add("Tin yêu cầu thêm " + experience.gapMonths() + " tháng kinh nghiệm khai báo; đây không phải kết luận về năng lực.");
        if (!skillDataAvailable && (!requiredKeys.isEmpty() || !preferredKeys.isEmpty()))
            recommendations.add("Hoàn thiện mục kỹ năng trong CV để có thể đối chiếu; hệ thống không suy diễn kỹ năng.");
        if (unresolvedJobSkills)
            recommendations.add("Một số kỹ năng của tin chưa có trong taxonomy nên thành phần kỹ năng chưa thể chấm.");
        if (!jobSkillDataKnown)
            recommendations.add("Bổ sung dữ liệu kỹ năng chính thức của tin trước khi kết luận skill gap.");

        return new Result(overall, skillScore, experienceScore, List.copyOf(matched), List.copyOf(missing),
                List.copyOf(matchedRequired), List.copyOf(missingRequired), List.copyOf(matchedPreferred),
                List.copyOf(missingPreferred), experience.gapMonths(), completeness,
                List.copyOf(explanations), List.copyOf(recommendations), "RULES", VERSION);
    }

    public DetailedResult evaluateDetailed(CvData cv, Extraction extraction, JobData job, List<Skill> taxonomy) {
        Result core = evaluate(cv, extraction, job, taxonomy);
        List<String> cvNames = new ArrayList<>();
        if (extraction != null && extraction.skills() != null) {
            extraction.skills().stream().map(Skill::name).forEach(cvNames::add);
        }
        if (cv.skills() != null) cv.skills().stream().map(s -> s.skillName()).forEach(cvNames::add);
        Set<String> cvKeys = normalizer.normalizeAll(cvNames);

        List<RelatedSkillHint> related = new ArrayList<>();
        for (String miss : core.missingSkills()) {
            List<String> hits = normalizer.findRelated(miss, cvKeys);
            if (!hits.isEmpty()) related.add(new RelatedSkillHint(miss, hits));
        }

        String jobText = (job.title() == null ? "" : job.title()) + " "
                + (job.level() == null ? "" : job.level());
        ExperienceMatcher.DetailedResult expDetail = experienceMatcher.evaluateWithContext(
                cv, job.minExperienceMonths(), jobText);

        List<String> limitations = new ArrayList<>();
        if (core.dataCompleteness() != DataCompleteness.COMPLETE) {
            limitations.add("Dữ liệu CV hoặc JD chưa đầy đủ (" + core.dataCompleteness() + "); chỉ tính trên thành phần có bằng chứng.");
        }
        if (!related.isEmpty()) {
            limitations.add("Kỹ năng liên quan được liệt kê để tham khảo và không cộng điểm như khớp trực tiếp.");
        }
        limitations.add("Điểm phản ánh mức khớp dữ liệu khai báo theo quy tắc, không phải xác suất trúng tuyển.");

        double sw = core.skillScore() != null && core.experienceScore() != null ? 0.8 : (core.skillScore() != null ? 1.0 : 0.0);
        double ew = core.skillScore() != null && core.experienceScore() != null ? 0.2 : (core.experienceScore() != null ? 1.0 : 0.0);
        return new DetailedResult(
                core,
                new ScoreBreakdown(core.skillScore(), core.experienceScore(), sw, ew),
                List.copyOf(related),
                expDetail,
                List.copyOf(limitations),
                SkillNormalizer.TAXONOMY_VERSION
        );
    }

    private List<String> names(Collection<Long> ids, Map<Long, Skill> byId) {
        if (ids == null) return List.of();
        Map<String, String> unique = new LinkedHashMap<>();
        for (Long id : ids) {
            Skill skill = byId.get(id);
            if (skill != null) unique.putIfAbsent(normalizer.key(skill.name()), skill.name());
        }
        return List.copyOf(unique.values());
    }

    private boolean containsUnknownId(Collection<Long> ids, Map<Long, Skill> byId) {
        return ids != null && ids.stream().anyMatch(id -> !byId.containsKey(id));
    }

    private List<String> selected(Set<String> skills, Set<String> evidence, Map<String, String> displayNames) {
        return skills.stream().filter(evidence::contains).map(key -> displayNames.getOrDefault(key, key)).toList();
    }

    private List<String> difference(Set<String> skills, Set<String> evidence, Map<String, String> displayNames) {
        return skills.stream().filter(skill -> !evidence.contains(skill))
                .map(key -> displayNames.getOrDefault(key, key)).toList();
    }
}
