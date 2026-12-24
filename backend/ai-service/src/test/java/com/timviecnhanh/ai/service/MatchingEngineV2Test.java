package com.timviecnhanh.ai.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.timviecnhanh.ai.api.Contracts.*;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class MatchingEngineV2Test {
    private final ObjectMapper json = new ObjectMapper();
    private final SkillNormalizer normalizer = new SkillNormalizer();
    private final MatchingEngineV2 engine = new MatchingEngineV2();

    @Test void aliasesNormalizeExactlyAndDeduplicateWithoutCollapsingSimilarSkills() {
        assertThat(normalizer.normalizeAll(List.of("JS", "JavaScript", "ReactJS", "React.js", "NodeJS",
                "Postgres", "SpringBoot", "C Sharp", "Golang", "K8s", "C++", "C#", ".NET", "Next.js")))
                .containsExactly("javascript", "react.js", "node.js", "postgresql", "spring boot", "c#",
                        "go", "kubernetes", "c++", ".net", "next.js");
        assertThat(normalizer.key("Java")).isNotEqualTo(normalizer.key("JavaScript"));
        assertThat(normalizer.key("C")).isNotEqualTo(normalizer.key("C++"));
        assertThat(normalizer.key("C++")).isNotEqualTo(normalizer.key("C#"));
        assertThat(normalizer.key("React")).isNotEqualTo(normalizer.key("React Native"));
        assertThat(normalizer.key("SQL")).isNotEqualTo(normalizer.key("MySQL"));
        assertThat(normalizer.key("Spring")).isNotEqualTo(normalizer.key("Spring Boot"));
        assertThat(normalizer.key("Docker")).isNotEqualTo(normalizer.key("Kubernetes"));
        assertThat(normalizer.key("HTML")).isNotEqualTo(normalizer.key("HTML5"));
    }

    @Test void v2SeparatesRequiredPreferredAndUsesWeightedSkillEvidence() throws Exception {
        CvData cv = cv("BUILDER", "{\"experience\":[]}", 0,
                List.of(new CvSkill(1L, "JS"), new CvSkill(2L, "JavaScript")));
        Extraction extraction = new Extraction(null, null, null,
                List.of(new Skill(1L, "JavaScript", List.of())), List.of("skills"), false);
        JobData job = job(0, List.of(1L, 2L), List.of(3L));
        var result = engine.evaluate(cv, extraction, job, taxonomy());

        assertThat(result.skillScore()).isEqualTo(42.9);
        assertThat(result.overallScore()).isEqualTo(42.9);
        assertThat(result.matchedRequiredSkills()).containsExactly("JavaScript");
        assertThat(result.missingRequiredSkills()).containsExactly("Node.js");
        assertThat(result.missingPreferredSkills()).containsExactly("Spring Boot");
        assertThat(result.dataCompleteness()).isEqualTo(MatchingEngineV2.DataCompleteness.COMPLETE);
    }

    @Test void v2DoesNotReturnZeroWhenBothDataSourcesAreInsufficient() throws Exception {
        CvData cv = cv("UPLOAD", "{}", 0, List.of());
        var result = engine.evaluate(cv, new Extraction(null, null, null, List.of(), List.of(), true),
                job(24, List.of(1L), List.of()), taxonomy());
        assertThat(result.overallScore()).isNull();
        assertThat(result.skillScore()).isNull();
        assertThat(result.experienceScore()).isNull();
        assertThat(result.dataCompleteness()).isEqualTo(MatchingEngineV2.DataCompleteness.INSUFFICIENT);
    }

    @Test void v2KeepsSingleAvailableComponentWithoutInventingTheOther() throws Exception {
        CvData cv = cv("BUILDER", "{}", 0, List.of(new CvSkill(1L, "NodeJS")));
        Extraction extraction = new Extraction(null, null, null,
                List.of(new Skill(1L, "Node.js", List.of())), List.of("skills"), false);
        var result = engine.evaluate(cv, extraction, job(36, List.of(2L), List.of()), taxonomy());
        assertThat(result.skillScore()).isEqualTo(100.0);
        assertThat(result.experienceScore()).isNull();
        assertThat(result.overallScore()).isEqualTo(100.0);
    }

    @Test void experienceUnionsOverlappingEmploymentAndDoesNotCountPersonalProjects() throws Exception {
        CvData cv = cv("BUILDER", "{\"experience\":["
                + "{\"startDate\":\"2022-01\",\"endDate\":\"2022-12\"},"
                + "{\"startDate\":\"2022-06\",\"endDate\":\"2023-05\"}],"
                + "\"projects\":[{\"startDate\":\"2018-01\",\"endDate\":\"2021-01\"}]}", 0, List.of());
        var result = new ExperienceMatcher().evaluate(cv, 24);
        assertThat(result.experienceMonths()).isEqualTo(17);
        assertThat(result.gapMonths()).isEqualTo(7);
        assertThat(result.score()).isEqualTo(70.8);
    }

    @Test void noExperienceRequirementIsNotAZeroScoreAndCurrentRoleCanBeOpenEnded() throws Exception {
        CvData noneRequired = cv("UPLOAD", "{}", 0, List.of());
        assertThat(new ExperienceMatcher().evaluate(noneRequired, 0).score()).isNull();

        CvData current = cv("BUILDER", "{\"experience\":[{\"startDate\":\"2020-01\"}]}", 0, List.of());
        assertThat(new ExperienceMatcher().evaluate(current, 12).experienceMonths()).isGreaterThan(12);
    }

    @Test void v2DoesNotInventRequiredPreferredWhenJobSkillListsAreNull() throws Exception {
        JobData noSkillData = new JobData(1L, 1, "Role", "", "", "", 0, null, null);
        CvData cv = cv("BUILDER", "{\"experience\":[]}", 0, List.of(new CvSkill(1L, "Java")));
        var result = engine.evaluate(cv, new Extraction(null, null, null, List.of(), List.of(), false),
                noSkillData, taxonomy());
        assertThat(result.skillScore()).isNull();
        assertThat(result.overallScore()).isNull();
        assertThat(result.dataCompleteness()).isEqualTo(MatchingEngineV2.DataCompleteness.INSUFFICIENT);
    }

    private CvData cv(String source, String content, int months, List<CvSkill> skills) throws Exception {
        return new CvData(1L, 42L, 1, source, json.readTree(content), skills, months, 0);
    }

    private JobData job(int months, List<Long> required, List<Long> preferred) {
        return new JobData(9L, 1, "Developer", "", "", "", months, required, preferred);
    }

    private List<Skill> taxonomy() {
        return List.of(new Skill(1L, "JavaScript", List.of("JS")),
                new Skill(2L, "Node.js", List.of("NodeJS")),
                new Skill(3L, "Spring Boot", List.of("SpringBoot")));
    }
}
