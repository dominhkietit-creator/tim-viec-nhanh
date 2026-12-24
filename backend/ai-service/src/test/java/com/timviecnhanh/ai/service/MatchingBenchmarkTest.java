package com.timviecnhanh.ai.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.timviecnhanh.ai.api.Contracts.*;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

/** Deterministic synthetic pair set: 15 role families x 10 independently labeled scenarios. */
class MatchingBenchmarkTest {
    private static final List<Role> ROLES = List.of(
            new Role("backend-java", "Java", "Spring Boot", "SQL", "Java"),
            new Role("frontend-react", "React.js", "TypeScript", "CSS", "ReactJS"),
            new Role("fullstack", "Node.js", "React.js", "PostgreSQL", "NodeJS"),
            new Role("mobile", "Kotlin", "Android", "REST API", "Kotlin"),
            new Role("data-analyst", "SQL", "Excel", "Power BI", "SQL"),
            new Role("ai-ml", "Python", "Machine Learning", "PyTorch", "Python"),
            new Role("devops", "Docker", "Kubernetes", "CI/CD", "Docker"),
            new Role("tester-qa", "Selenium", "JUnit", "API testing", "Selenium"),
            new Role("business-analyst", "Requirements", "SQL", "UML", "Requirements"),
            new Role("marketing", "SEO", "Analytics", "Content", "SEO"),
            new Role("accounting", "Accounting", "Excel", "Tax reporting", "Accounting"),
            new Role("sales", "CRM", "Negotiation", "Pipeline", "CRM"),
            new Role("human-resources", "Recruiting", "Interviewing", "HRIS", "Recruiting"),
            new Role("education", "Teaching", "Curriculum", "Assessment", "Teaching"),
            new Role("finance", "Financial analysis", "Excel", "Banking", "Financial analysis"));

    private final ObjectMapper json = new ObjectMapper();
    private final MatchingEngine v1 = new MatchingEngine();
    private final MatchingEngineV2 v2 = new MatchingEngineV2();

    @Test void comparesV1AndV2OnSame150SyntheticPairsAndReportsRankingMetrics() throws Exception {
        List<PairResult> results = new ArrayList<>();
        for (int roleIndex = 0; roleIndex < ROLES.size(); roleIndex++) {
            for (Scenario scenario : Scenario.values()) {
                Role role = ROLES.get(roleIndex);
                Pair pair = pair(roleIndex, role, scenario);
                MatchView old = v1.compare(pair.cv(), pair.extraction(), pair.job());
                MatchingEngineV2.Result next = v2.evaluate(pair.cv(), pair.extraction(), pair.job(), pair.taxonomy());
                results.add(new PairResult(role.family(), scenario, scenario.rank(), old.overallScore(), next.overallScore(),
                        old.skillScore(), next.skillScore()));
            }
        }

        assertThat(results).hasSize(150);
        List<PairResult> rated = results.stream().filter(row -> row.expectedRank() >= 0).toList();
        double v1Pairwise = pairwiseAccuracy(rated, false);
        double v2Pairwise = pairwiseAccuracy(rated, true);
        long v1Aliases = results.stream().filter(row -> row.scenario() == Scenario.ALIAS)
                .filter(row -> row.v1Score() != null && row.v1Score() >= 99.9).count();
        long v2Aliases = results.stream().filter(row -> row.scenario() == Scenario.ALIAS)
                .filter(row -> row.v2Score() != null && row.v2Score() >= 99.9).count();
        long v1FalseNearMatches = results.stream().filter(row -> row.scenario() == Scenario.NEAR_SIMILAR)
                .filter(row -> row.v1SkillScore() != null && row.v1SkillScore() > 0).count();
        long v2FalseNearMatches = results.stream().filter(row -> row.scenario() == Scenario.NEAR_SIMILAR)
                .filter(row -> row.v2SkillScore() != null && row.v2SkillScore() > 0).count();

        System.out.printf(java.util.Locale.ROOT,
                "MATCH_BENCH pairs=%d families=%d rated=%d pairwiseV1=%.3f pairwiseV2=%.3f aliasTopV1=%d/15 aliasTopV2=%d/15 falseNearV1=%d falseNearV2=%d insufficient=%d%n",
                results.size(), ROLES.size(), rated.size(), v1Pairwise, v2Pairwise, v1Aliases, v2Aliases,
                v1FalseNearMatches, v2FalseNearMatches,
                results.stream().filter(row -> row.scenario() == Scenario.INSUFFICIENT).count());
        for (String family : ROLES.stream().map(Role::family).toList()) {
            List<PairResult> group = results.stream().filter(row -> row.family().equals(family)).toList();
            System.out.printf(java.util.Locale.ROOT,
                    "MATCH_BENCH_GROUP family=%s pairs=%d pairwiseV1=%.3f pairwiseV2=%.3f%n",
                    family, group.size(), pairwiseAccuracy(group.stream().filter(row -> row.expectedRank() >= 0).toList(), false),
                    pairwiseAccuracy(group.stream().filter(row -> row.expectedRank() >= 0).toList(), true));
        }
        benchmarkWarmLatency();
    }

    private Pair pair(int roleIndex, Role role, Scenario scenario) throws Exception {
        long base = roleIndex * 10L;
        List<Skill> taxonomy = List.of(new Skill(base + 1, role.requiredA(), List.of(role.alias())),
                new Skill(base + 2, role.requiredB(), List.of()), new Skill(base + 3, role.preferred(), List.of()));
        List<Long> required = List.of(base + 1, base + 2);
        List<Long> preferred = List.of(base + 3);
        int minimum = 24;
        int months = 24;
        List<CvSkill> cvSkills = new ArrayList<>();
        List<Skill> extracted = new ArrayList<>();
        List<String> sections = List.of("skills");
        String content = "{}";
        List<Long> jobRequired = required;
        List<Long> jobPreferred = preferred;

        switch (scenario) {
            case FULL -> { add(cvSkills, extracted, taxonomy.get(0)); add(cvSkills, extracted, taxonomy.get(1)); add(cvSkills, extracted, taxonomy.get(2)); }
            case PARTIAL -> { add(cvSkills, extracted, taxonomy.get(0)); months = 12; }
            case DIFFERENT -> add(cvSkills, extracted, new Skill(base + 8, "Unrelated " + role.requiredA(), List.of()));
            case INSUFFICIENT -> { sections = List.of(); months = 0; }
            case NO_JOB_SKILLS -> { jobRequired = List.of(); jobPreferred = List.of(); }
            case ALIAS -> {
                add(cvSkills, extracted, new Skill(taxonomy.get(0).id(), role.alias(), taxonomy.get(0).aliases()));
                add(cvSkills, extracted, taxonomy.get(1)); add(cvSkills, extracted, taxonomy.get(2));
            }
            case DUPLICATE -> {
                add(cvSkills, extracted, taxonomy.get(0)); add(cvSkills, extracted, taxonomy.get(0));
                add(cvSkills, extracted, taxonomy.get(1)); add(cvSkills, extracted, taxonomy.get(2));
            }
            case NEAR_SIMILAR -> add(cvSkills, extracted, new Skill(base + 9, nearSkill(role), List.of()));
            case OVERLAPPING_EXPERIENCE -> {
                add(cvSkills, extracted, taxonomy.get(0)); add(cvSkills, extracted, taxonomy.get(1)); add(cvSkills, extracted, taxonomy.get(2));
                months = 24;
                content = "{\"experience\":[{\"startDate\":\"2022-01\",\"endDate\":\"2022-12\"},"
                        + "{\"startDate\":\"2022-06\",\"endDate\":\"2023-05\"}],\"projects\":[{\"startDate\":\"2018-01\",\"endDate\":\"2021-01\"}]}";
            }
            case NEW_GRADUATE -> {
                add(cvSkills, extracted, taxonomy.get(0)); add(cvSkills, extracted, taxonomy.get(1)); add(cvSkills, extracted, taxonomy.get(2));
                months = 0; content = "{\"experience\":[]}";
            }
        }
        CvData cv = new CvData(1L, 42L, 1, "BUILDER", json.readTree(content), cvSkills, months, 0);
        Extraction extraction = new Extraction(null, null, null, extracted, sections, false);
        JobData job = new JobData(900L, 1, role.family(), "", "", "", minimum, jobRequired, jobPreferred);
        return new Pair(cv, extraction, job, taxonomy);
    }

    private void add(List<CvSkill> cv, List<Skill> extracted, Skill skill) {
        cv.add(new CvSkill(skill.id(), skill.name()));
        extracted.add(skill);
    }

    private String nearSkill(Role role) {
        if ("Java".equalsIgnoreCase(role.requiredA())) return "JavaScript";
        if ("React.js".equalsIgnoreCase(role.requiredA())) return "React Native";
        return role.requiredA() + " adjacent";
    }

    private double pairwiseAccuracy(List<PairResult> rows, boolean candidate) {
        int comparable = 0;
        double correct = 0;
        for (int i = 0; i < rows.size(); i++) for (int j = i + 1; j < rows.size(); j++) {
            PairResult a = rows.get(i), b = rows.get(j);
            if (a.expectedRank() == b.expectedRank()) continue;
            Double aScore = candidate ? a.v2Score() : a.v1Score();
            Double bScore = candidate ? b.v2Score() : b.v1Score();
            if (aScore == null || bScore == null) continue;
            comparable++;
            int predicted = Double.compare(aScore, bScore);
            int expected = Integer.compare(a.expectedRank(), b.expectedRank());
            if (Integer.signum(predicted) == Integer.signum(expected)) correct++;
            else if (predicted == 0) correct += 0.5;
        }
        return comparable == 0 ? 0 : correct / comparable;
    }

    private void benchmarkWarmLatency() throws Exception {
        for (int count : List.of(3, 15, 30)) {
            List<Skill> taxonomy = new ArrayList<>();
            List<CvSkill> cvSkills = new ArrayList<>();
            List<Long> ids = new ArrayList<>();
            for (int i = 1; i <= count; i++) {
                Skill skill = new Skill((long) i, "Synthetic skill " + i, List.of());
                taxonomy.add(skill);
                cvSkills.add(new CvSkill(skill.id(), skill.name()));
                ids.add(skill.id());
            }
            CvData cv = new CvData(1L, 42L, 1, "BUILDER", json.readTree("{}"), cvSkills, 24, 0);
            Extraction extraction = new Extraction(null, null, null, taxonomy, List.of("skills"), false);
            JobData job = new JobData(900L, 1, "Synthetic benchmark", "", "", "", 24, ids, List.of());
            var v1Times = measure(() -> v1.compare(cv, extraction, job));
            var v2Times = measure(() -> v2.evaluate(cv, extraction, job, taxonomy));
            System.out.printf(java.util.Locale.ROOT,
                    "MATCH_PERF requiredSkills=%d v1p50Us=%.3f v1p95Us=%.3f v1p99Us=%.3f v2p50Us=%.3f v2p95Us=%.3f v2p99Us=%.3f%n",
                    count, v1Times[0], v1Times[1], v1Times[2], v2Times[0], v2Times[1], v2Times[2]);
        }
    }

    private double[] measure(Runnable operation) {
        for (int i = 0; i < 500; i++) operation.run();
        long[] nanos = new long[2000];
        for (int i = 0; i < nanos.length; i++) {
            long start = System.nanoTime();
            operation.run();
            nanos[i] = System.nanoTime() - start;
        }
        Arrays.sort(nanos);
        return new double[] {micros(nanos, .50), micros(nanos, .95), micros(nanos, .99)};
    }

    private double micros(long[] sorted, double percentile) {
        int index = Math.min(sorted.length - 1, (int) Math.ceil(sorted.length * percentile) - 1);
        return sorted[index] / 1000.0;
    }

    private record Role(String family, String requiredA, String requiredB, String preferred, String alias) {}
    private record Pair(CvData cv, Extraction extraction, JobData job, List<Skill> taxonomy) {}
    private record PairResult(String family, Scenario scenario, int expectedRank, Double v1Score, Double v2Score,
                              Double v1SkillScore, Double v2SkillScore) {}
    private enum Scenario {
        FULL(3), PARTIAL(2), DIFFERENT(0), INSUFFICIENT(-1), NO_JOB_SKILLS(3),
        ALIAS(3), DUPLICATE(3), NEAR_SIMILAR(0), OVERLAPPING_EXPERIENCE(2), NEW_GRADUATE(2);
        private final int rank;
        Scenario(int rank) { this.rank = rank; }
        int rank() { return rank; }
    }
}
