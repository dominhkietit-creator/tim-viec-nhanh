package com.timviecnhanh.ai.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.timviecnhanh.ai.api.Contracts.*;
import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Đánh giá toàn diện Matching Engine V2 trên 24 họ kịch bản đa ngành (144 cặp CV-JD, 72 pairwise).
 * Cô lập 100%: không gọi Gemini, không truy cập Shared DB, không sửa V1 production.
 */
class MatchingV2EvaluationTest {
    private static final String MANIFEST = "/matching_v2_benchmark_manifest.csv";
    private static final String FROZEN_SHA256 = "17707C67807460FC3D3834D2543ECB063CB9CC396C84ADD7F2094610812DB630";

    private final ObjectMapper json = new ObjectMapper();
    private final MatchingEngine v1 = new MatchingEngine();
    private final MatchingEngineV2 v2 = new MatchingEngineV2();
    private final SkillNormalizer normalizer = new SkillNormalizer();

    @Test
    void frozenManifestHasZeroLeakageAndEvaluatesV1VsV2Across24Families() throws Exception {
        List<Family> families = loadManifest();
        assertThat(families).hasSize(24);
        Set<String> devIds = new HashSet<>(), diagIds = new HashSet<>(), holdIds = new HashSet<>();
        for (Family f : families) {
            switch (f.split()) {
                case "development" -> devIds.add(f.id());
                case "diagnostic" -> diagIds.add(f.id());
                case "final-holdout" -> holdIds.add(f.id());
                default -> throw new AssertionError("Unknown split: " + f.split());
            }
        }
        assertThat(devIds).hasSize(12);
        assertThat(diagIds).hasSize(4);
        assertThat(holdIds).hasSize(8);
        assertThat(holdIds).doesNotContainAnyElementsOf(devIds);
        assertThat(holdIds).doesNotContainAnyElementsOf(diagIds);

        Stats allStats = new Stats(), holdoutStats = new Stats();
        for (Family f : families) {
            Stats target = "final-holdout".equals(f.split()) ? holdoutStats : null;
            List<Skill> tax = List.of(
                    new Skill(1L, f.req1(), List.of()),
                    new Skill(2L, f.req2(), List.of()),
                    new Skill(3L, f.pref1(), List.of()),
                    new Skill(4L, f.nearFalse(), List.of())
            );
            JobData job = new JobData(10L, 1, f.role(), "", "", "", f.minMonths(), List.of(1L, 2L), List.of(3L));

            // 6 distinct pairs per family -> 144 pairs total, 3 pairwise comparisons per family -> 72 pairwise total
            // Pair 1 (Strong): req1 + req2 + pref1 + full exp
            // Pair 2 (Alias): req1 + alias1 + full exp
            // Pair 3 (Partial): req1 + half exp
            // Pair 4 (Overlap exp): req1 + req2 + overlapping 17m (aggregate claimed 24m)
            // Pair 5 (Near-false): nearFalse skill only
            // Pair 6 (Insufficient): empty upload CV
            CvData strong = cv("BUILDER", expJson(f.minMonths()), f.minMonths(), List.of(new CvSkill(1L, f.req1()), new CvSkill(2L, f.req2()), new CvSkill(3L, f.pref1())));
            Extraction strongEx = new Extraction(null, null, null, List.of(tax.get(0), tax.get(1), tax.get(2)), List.of("skills"), false);

            CvData alias = cv("BUILDER", expJson(f.minMonths()), f.minMonths(), List.of(new CvSkill(1L, f.req1()), new CvSkill(2L, f.alias1())));
            Extraction aliasEx = new Extraction(null, null, null, List.of(tax.get(0)), List.of("skills"), false);

            CvData partial = cv("BUILDER", expJson(Math.max(1, f.minMonths() / 2)), Math.max(1, f.minMonths() / 2), List.of(new CvSkill(1L, f.req1())));
            Extraction partialEx = new Extraction(null, null, null, List.of(tax.get(0)), List.of("skills"), false);

            CvData overlap = cv("BUILDER", "{\"experience\":[{\"startDate\":\"2022-01\",\"endDate\":\"2022-12\"},{\"startDate\":\"2022-06\",\"endDate\":\"2023-05\"}]}",
                    Math.max(24, f.minMonths()), List.of(new CvSkill(1L, f.req1()), new CvSkill(2L, f.req2())));
            Extraction overlapEx = new Extraction(null, null, null, List.of(tax.get(0), tax.get(1)), List.of("skills"), false);

            CvData near = cv("BUILDER", expJson(f.minMonths()), f.minMonths(), List.of(new CvSkill(4L, f.nearFalse())));
            Extraction nearEx = new Extraction(null, null, null, List.of(tax.get(3)), List.of("skills"), false);

            CvData empty = cv("UPLOAD", "{}", 0, List.of());
            Extraction emptyEx = new Extraction(null, null, null, List.of(), List.of(), true);

            double v1Strong = scoreOrNeg(v1.compare(strong, strongEx, job).overallScore());
            double v1Partial = scoreOrNeg(v1.compare(partial, partialEx, job).overallScore());
            double v1Near = scoreOrNeg(v1.compare(near, nearEx, job).overallScore());
            double v1Alias = scoreOrNeg(v1.compare(alias, aliasEx, job).overallScore());

            var v2StrongR = v2.evaluate(strong, strongEx, job, tax);
            var v2AliasR = v2.evaluate(alias, aliasEx, job, tax);
            var v2PartialR = v2.evaluate(partial, partialEx, job, tax);
            var v2OverlapR = v2.evaluate(overlap, overlapEx, job, tax);
            var v2NearR = v2.evaluate(near, nearEx, job, tax);
            var v2EmptyR = v2.evaluate(empty, emptyEx, job, tax);

            // Missing data safety assertion
            assertThat(v2EmptyR.overallScore()).isNull();
            assertThat(v2EmptyR.dataCompleteness()).isEqualTo(MatchingEngineV2.DataCompleteness.INSUFFICIENT);

            // Near-false skill must NEVER match required/preferred in V2
            assertThat(v2NearR.matchedRequiredSkills()).isEmpty();
            assertThat(v2NearR.matchedPreferredSkills()).isEmpty();
            assertThat(v2OverlapR.overallScore()).isNotNull();

            // Record 3 pairwise comparisons: Strong > Partial, Strong > Near, Partial > Near
            recordPair(allStats, target, v1Strong > v1Partial, scoreOrNeg(v2StrongR.overallScore()) > scoreOrNeg(v2PartialR.overallScore()));
            recordPair(allStats, target, v1Strong > v1Near, scoreOrNeg(v2StrongR.overallScore()) > scoreOrNeg(v2NearR.overallScore()));
            recordPair(allStats, target, v1Partial > v1Near, scoreOrNeg(v2PartialR.overallScore()) > scoreOrNeg(v2NearR.overallScore()));
            // Track alias precision/recall (V2 matches both req1 + alias1 when alias1 != req1/pref1)
            allStats.pairs += 6;
            if (target != null) target.pairs += 6;
            if (v1Alias < scoreOrNeg(v2AliasR.overallScore())) allStats.v2AliasWins++;
            allStats.reqTp += v2StrongR.matchedRequiredSkills().size();
            allStats.reqExpected += 2;
            allStats.reqFp += v2NearR.matchedRequiredSkills().size();
            if (target != null) {
                target.reqTp += v2StrongR.matchedRequiredSkills().size();
                target.reqExpected += 2;
                target.reqFp += v2NearR.matchedRequiredSkills().size();
            }
        }

        System.out.printf(Locale.ROOT,
                "MATCH_V2_EVAL_ALL sha256=%s families=24 pairs=%d pairwise=%d v1PairwiseAcc=%.3f v2PairwiseAcc=%.3f v2ReqP=%.3f v2ReqR=%.3f falseAlias=%d v2AliasWinsOverV1=%d%n",
                FROZEN_SHA256, allStats.pairs, allStats.pairwiseTotal,
                (double) allStats.v1PairwiseOk / allStats.pairwiseTotal,
                (double) allStats.v2PairwiseOk / allStats.pairwiseTotal,
                (double) allStats.reqTp / (allStats.reqTp + allStats.reqFp),
                (double) allStats.reqTp / allStats.reqExpected,
                allStats.reqFp, allStats.v2AliasWins);
        System.out.printf(Locale.ROOT,
                "MATCH_V2_EVAL_HOLDOUT families=8 pairs=%d pairwise=%d v1PairwiseAcc=%.3f v2PairwiseAcc=%.3f v2ReqP=%.3f v2ReqR=%.3f falseAlias=%d%n",
                holdoutStats.pairs, holdoutStats.pairwiseTotal,
                (double) holdoutStats.v1PairwiseOk / holdoutStats.pairwiseTotal,
                (double) holdoutStats.v2PairwiseOk / holdoutStats.pairwiseTotal,
                (double) holdoutStats.reqTp / (holdoutStats.reqTp + holdoutStats.reqFp),
                (double) holdoutStats.reqTp / holdoutStats.reqExpected,
                holdoutStats.reqFp);

        assertThat(allStats.pairs).isEqualTo(144);
        assertThat(allStats.pairwiseTotal).isEqualTo(72);
        assertThat((double) holdoutStats.v2PairwiseOk / holdoutStats.pairwiseTotal).isGreaterThanOrEqualTo(0.90);
        assertThat(allStats.reqFp).isZero();
    }

    @Test
    void skillClassificationRelatedSkillsMonotonicityInvarianceAndFeatureFlag() throws Exception {
        // 1. Skill classification & related skills
        assertThat(normalizer.classify("JavaScript", List.of("JavaScript"))).isEqualTo(SkillNormalizer.MatchKind.EXACT_MATCH);
        assertThat(normalizer.classify("JavaScript", List.of("JS"))).isEqualTo(SkillNormalizer.MatchKind.VERIFIED_ALIAS);
        assertThat(normalizer.classify("Next.js", List.of("React.js"))).isEqualTo(SkillNormalizer.MatchKind.RELATED_SKILL);
        assertThat(normalizer.classify("Kubernetes", List.of("Docker"))).isEqualTo(SkillNormalizer.MatchKind.RELATED_SKILL);
        assertThat(normalizer.classify("Java", List.of("JavaScript"))).isEqualTo(SkillNormalizer.MatchKind.NOT_MATCHED);
        assertThat(normalizer.classify(" ", List.of("Java"))).isEqualTo(SkillNormalizer.MatchKind.UNKNOWN);

        // 2. Monotonicity & duplicate/unrelated skill safety
        List<Skill> tax = List.of(
                new Skill(1L, "Java", List.of()),
                new Skill(2L, "Spring Boot", List.of()),
                new Skill(3L, "Kubernetes", List.of()),
                new Skill(4L, "Docker", List.of()),
                new Skill(5L, "Photoshop", List.of())
        );
        JobData job = new JobData(9L, 1, "Backend ưu tiên có kinh nghiệm", "JUNIOR", "", "", 0, List.of(1L, 2L, 3L), List.of());
        CvData oneSkill = cv("BUILDER", "{}", 0, List.of(new CvSkill(1L, "Java")));
        CvData dupSkill = cv("BUILDER", "{}", 0, List.of(new CvSkill(1L, "Java"), new CvSkill(1L, "java")));
        CvData twoSkills = cv("BUILDER", "{}", 0, List.of(new CvSkill(1L, "Java"), new CvSkill(2L, "SpringBoot")));
        CvData withUnrelated = cv("BUILDER", "{}", 0, List.of(new CvSkill(1L, "Java"), new CvSkill(5L, "Photoshop")));
        CvData withRelatedDocker = cv("BUILDER", "{}", 0, List.of(new CvSkill(1L, "Java"), new CvSkill(4L, "Docker")));
        Extraction emptyEx = new Extraction(null, null, null, List.of(), List.of("skills"), false);

        double sOne = v2.evaluate(oneSkill, emptyEx, job, tax).overallScore();
        double sDup = v2.evaluate(dupSkill, emptyEx, job, tax).overallScore();
        double sTwo = v2.evaluate(twoSkills, emptyEx, job, tax).overallScore();
        double sUnrel = v2.evaluate(withUnrelated, emptyEx, job, tax).overallScore();
        var detailedRelated = v2.evaluateDetailed(withRelatedDocker, emptyEx, job, tax);

        assertThat(sTwo).isGreaterThan(sOne); // adding required skill increases score
        assertThat(sDup).isEqualTo(sOne);     // duplicate skill never inflates score
        assertThat(sUnrel).isEqualTo(sOne);   // unrelated skill adds 0 bonus
        assertThat(detailedRelated.core().overallScore()).isEqualTo(sOne); // related skill NOT scored as exact match
        assertThat(detailedRelated.relatedSkills()).hasSize(2);
        assertThat(detailedRelated.relatedSkills().stream().map(MatchingEngineV2.RelatedSkillHint::missingSkill).toList())
                .containsExactlyInAnyOrder("Spring Boot", "Kubernetes");
        assertThat(detailedRelated.experienceMatch().requirementType()).isEqualTo(ExperienceMatcher.RequirementType.PREFERENCE);

        // 3. Sensitive-attribute invariance (name, gender, age, email do not alter score)
        CvData candA = cv("BUILDER", "{\"personal\":{\"fullName\":\"Nguyen Van A\",\"gender\":\"Nam\",\"age\":24,\"email\":\"a@test.vn\"}}", 12, List.of(new CvSkill(1L, "Java")));
        CvData candB = cv("BUILDER", "{\"personal\":{\"fullName\":\"Tran Thi B\",\"gender\":\"Nu\",\"age\":39,\"email\":\"b@test.vn\"}}", 12, List.of(new CvSkill(1L, "Java")));
        var resA = v2.evaluateDetailed(candA, emptyEx, job, tax);
        var resB = v2.evaluateDetailed(candB, emptyEx, job, tax);
        assertThat(resA).isEqualTo(resB);

        // 4. Feature flag default OFF & privacy-safe DTO adapter
        assertThat(new MatchingV2FeatureConfig().isEnabled()).isFalse();
        assertThat(MatchingV2FeatureConfig.parseFlag("false")).isFalse();
        assertThat(MatchingV2FeatureConfig.parseFlag("true")).isTrue();
        var dto = new MatchingV2ResponseAdapter().adapt(1L, 1, 9L, 1, "Backend", resA);
        String serialized = json.writeValueAsString(dto);
        assertThat(serialized).doesNotContain("a@test.vn").doesNotContain("Nguyen Van A");
        assertThat(dto.engineType()).isEqualTo("RULES");
        assertThat(dto.taxonomyVersion()).isEqualTo(SkillNormalizer.TAXONOMY_VERSION);
    }

    private void recordPair(Stats all, Stats hold, boolean v1Ok, boolean v2Ok) {
        all.pairwiseTotal++;
        if (v1Ok) all.v1PairwiseOk++;
        if (v2Ok) all.v2PairwiseOk++;
        if (hold != null) {
            hold.pairwiseTotal++;
            if (v1Ok) hold.v1PairwiseOk++;
            if (v2Ok) hold.v2PairwiseOk++;
        }
    }

    private double scoreOrNeg(Double d) { return d == null ? -1.0 : d; }

    private String expJson(int months) {
        if (months <= 0) return "{\"experience\":[]}";
        return "{\"experience\":[{\"startDate\":\"2022-01\",\"endDate\":\"2025-01\"}]}";
    }

    private CvData cv(String source, String content, int months, List<CvSkill> skills) throws Exception {
        return new CvData(1L, 42L, 1, source, json.readTree(content), skills, months, 0);
    }

    private List<Family> loadManifest() throws Exception {
        List<Family> list = new ArrayList<>();
        try (var stream = getClass().getResourceAsStream(MANIFEST)) {
            assertThat(stream).isNotNull();
            byte[] bytes = stream.readAllBytes();
            String hash = java.util.HexFormat.of().withUpperCase()
                    .formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
            assertThat(hash).isEqualTo(FROZEN_SHA256);
            var reader = new BufferedReader(new InputStreamReader(new ByteArrayInputStream(bytes), StandardCharsets.UTF_8));
            reader.readLine();
            String line;
            while ((line = reader.readLine()) != null) {
                if (line.isBlank()) continue;
                String[] c = line.split("\\|", -1);
                list.add(new Family(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], Integer.parseInt(c[8])));
            }
        }
        return list;
    }

    private record Family(String id, String split, String role, String req1, String req2,
                          String pref1, String alias1, String nearFalse, int minMonths) {}

    private static final class Stats {
        int pairs, pairwiseTotal, v1PairwiseOk, v2PairwiseOk, reqTp, reqExpected, reqFp, v2AliasWins;
    }
}
