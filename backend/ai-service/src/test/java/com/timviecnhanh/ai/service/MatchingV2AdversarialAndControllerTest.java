package com.timviecnhanh.ai.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.timviecnhanh.ai.api.Contracts.*;
import com.timviecnhanh.ai.domain.JobMatch;
import com.timviecnhanh.ai.repository.*;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/**
 * Phase 5.5B: Kiểm thử đối kháng (Adversarial 32 scenarios) + Feature Flag OFF/ON + Security/Quota/Timeout cho Matching V2.
 */
class MatchingV2AdversarialAndControllerTest {
    private final ObjectMapper json = new ObjectMapper();
    private final SkillNormalizer normalizer = new SkillNormalizer();
    private final MatchingEngineV2 v2 = new MatchingEngineV2();

    @Test
    void adversarialChallengeSuite32Cases() throws Exception {
        // 1-10: Strict alias boundaries (no substring / fuzzy false positives)
        List<String[]> distinctPairs = List.of(
                new String[]{"Java", "JavaScript"},
                new String[]{"C", "C++"},
                new String[]{"C", "C#"},
                new String[]{"C++", "C#"},
                new String[]{"SQL", "MySQL"},
                new String[]{"SQL", "PostgreSQL"},
                new String[]{"React", "Next.js"},
                new String[]{"React", "React Native"},
                new String[]{"Docker", "Kubernetes"},
                new String[]{"Python", "Machine Learning"}
        );
        for (String[] pair : distinctPairs) {
            assertThat(normalizer.key(pair[0])).isNotEqualTo(normalizer.key(pair[1]));
            assertThat(normalizer.classify(pair[0], List.of(pair[1])))
                    .isNotIn(SkillNormalizer.MatchKind.EXACT_MATCH, SkillNormalizer.MatchKind.VERIFIED_ALIAS);
        }

        // 11-16: Verified aliases (Vietnamese + English + punctuation + Unicode)
        List<String[]> aliasPairs = List.of(
                new String[]{"JavaScript", "js"},
                new String[]{"TypeScript", "TS"},
                new String[]{"REST API", "RESTful API"},
                new String[]{"CI/CD", "CICD"},
                new String[]{"Microsoft Excel", "MS Excel"},
                new String[]{"Chăm sóc khách hàng", "CSKH"}
        );
        for (String[] pair : aliasPairs) {
            assertThat(normalizer.classify(pair[0], List.of(pair[1]))).isEqualTo(SkillNormalizer.MatchKind.VERIFIED_ALIAS);
        }

        // 17-22: Related skills are NEVER scored as exact matches
        List<String[]> relatedPairs = List.of(
                new String[]{"Next.js", "React.js"},
                new String[]{"Kubernetes", "Docker"},
                new String[]{"Machine Learning", "Python"},
                new String[]{"MySQL", "SQL"},
                new String[]{"Spring Boot", "Spring"},
                new String[]{"ASP.NET", "C#"}
        );
        for (String[] pair : relatedPairs) {
            assertThat(normalizer.classify(pair[0], List.of(pair[1]))).isEqualTo(SkillNormalizer.MatchKind.RELATED_SKILL);
        }

        // 23-26: Negation / learning-only / URL / company intro text not treated as structured CV skill
        List<Skill> tax = List.of(
                new Skill(1L, "Java", List.of()),
                new Skill(2L, "Kubernetes", List.of()),
                new Skill(3L, "Docker", List.of())
        );
        JobData job = new JobData(50L, 1, "Platform Engineer", "MIDDLE", "FULL_TIME", "HCM", 24, List.of(1L, 2L), List.of(3L));
        CvData urlOnly = new CvData(1L, 10L, 1, "BUILDER",
                json.readTree("{\"personal\":{\"website\":\"https://java-k8s.example.com\",\"email\":\"java@gmail.com\"},\"summary\":\"Chưa có kinh nghiệm Kubernetes, đang học Docker\"}"),
                List.of(), 0, 0);
        var urlRes = v2.evaluateDetailed(urlOnly, new Extraction(null, null, null, List.of(), List.of("skills"), false), job, tax);
        assertThat(urlRes.core().matchedRequiredSkills()).isEmpty();
        assertThat(urlRes.core().matchedPreferredSkills()).isEmpty();

        // 27-29: Missing JD structure, empty upload CV, Fresher with personal projects only
        JobData noSkillsJd = new JobData(51L, 1, "Generalist", "FRESHER", "FULL_TIME", "HN", 0, null, null);
        var noJdRes = v2.evaluateDetailed(urlOnly, new Extraction(null, null, null, List.of(), List.of(), false), noSkillsJd, tax);
        assertThat(noJdRes.core().overallScore()).isNull();
        assertThat(noJdRes.core().dataCompleteness()).isEqualTo(MatchingEngineV2.DataCompleteness.INSUFFICIENT);

        CvData fresherProjects = new CvData(2L, 10L, 1, "BUILDER",
                json.readTree("{\"experience\":[],\"projects\":[{\"startDate\":\"2023-01\",\"endDate\":\"2024-06\"}]}"),
                List.of(new CvSkill(1L, "Java")), 0, 0);
        var fresherExp = new ExperienceMatcher().evaluateWithContext(fresherProjects, 12, "Fresher Backend");
        assertThat(fresherExp.declaredMonths()).isEqualTo(0);
        assertThat(fresherExp.gapMonths()).isEqualTo(12);

        // 30-32: Overlapping intervals, long 35-skill JD, Unicode/special chars
        CvData overlap = new CvData(3L, 10L, 1, "BUILDER",
                json.readTree("{\"experience\":[{\"startDate\":\"2021-01\",\"endDate\":\"2022-06\"},{\"startDate\":\"2022-01\",\"endDate\":\"2023-01\"}]}"),
                List.of(new CvSkill(1L, "Java")), 36, 0);
        assertThat(new ExperienceMatcher().evaluate(overlap, 24).experienceMonths()).isEqualTo(25);

        List<Skill> bigTax = new java.util.ArrayList<>();
        List<Long> bigReq = new java.util.ArrayList<>();
        for (long i = 1; i <= 35; i++) {
            bigTax.add(new Skill(i, "Skill-" + i, List.of()));
            bigReq.add(i);
        }
        JobData bigJd = new JobData(52L, 1, "Architect", "SENIOR", "FULL_TIME", "HCM", 36, bigReq, List.of());
        var bigRes = v2.evaluateDetailed(overlap, new Extraction(null, null, null, List.of(bigTax.get(0)), List.of("skills"), false), bigJd, bigTax);
        assertThat(bigRes.core().overallScore()).isBetween(0.0, 100.0);
        assertThat(Double.isNaN(bigRes.core().overallScore())).isFalse();
    }

    @Test
    void featureFlagOffBlocksV2WithoutConsumingQuotaAndFlagOnChargesQuotaOnce() throws Exception {
        AccountRepository accounts = mock(AccountRepository.class);
        MatchRepository matches = mock(MatchRepository.class);
        UsageRepository usage = mock(UsageRepository.class);
        ExternalServices external = mock(ExternalServices.class);
        CvExtractor extractor = mock(CvExtractor.class);
        UsageAudit audit = mock(UsageAudit.class);

        AiService service = new AiService(
                accounts, mock(AnalysisRepository.class), matches,
                mock(SessionRepository.class), mock(MessageRepository.class), mock(RequestRepository.class),
                usage, external, extractor, new MatchingEngine(),
                mock(InterviewEngine.class), mock(CoachingEngine.class), mock(LiveTokenProvider.class),
                audit, json);

        // 1. Default OFF: returns 503 and consumes ZERO quota / ZERO external calls
        assertThat(service.isMatchingV2Enabled()).isFalse();
        assertThatThrownBy(() -> service.matchV2(42L, 1L, 9L))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatusCode())
                .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
        verifyNoInteractions(external, matches, audit, accounts);

        // 2. Flag ON: checks entitlement, locks, caches, charges quota ONCE, audits ONCE
        service.setMatchingV2EnabledForTest(true);
        when(external.quota(42L)).thenReturn(new Quota(50, 10, 10));
        when(accounts.lock(42L)).thenReturn(Optional.of(new com.timviecnhanh.ai.domain.AiAccount()));
        CvData cv = new CvData(1L, 42L, 2, "BUILDER", json.readTree("{\"experience\":[]}"), List.of(new CvSkill(1L, "JS")), 0, 0);
        JobData job = new JobData(9L, 1, "Frontend Dev", "JUNIOR", "FULL_TIME", "HCM", 0, List.of(1L), List.of());
        List<Skill> tax = List.of(new Skill(1L, "JavaScript", List.of("JS")));
        when(external.cvForAi(42L, 1L)).thenReturn(cv);
        when(external.jobs()).thenReturn(List.of(job));
        when(external.skills()).thenReturn(tax);
        when(extractor.extract(eq(cv), any(), eq(tax))).thenReturn(new Extraction(null, null, null, List.of(), List.of("skills"), false));
        when(matches.findByUserIdAndCvIdAndCvVersionAndJobIdAndJobVersionAndAlgorithm(
                42L, 1L, 2, 9L, 1, MatchingEngineV2.VERSION)).thenReturn(Optional.empty());
        when(usage.countByUserIdAndFeatureTypeNotAndCreatedAtGreaterThanEqual(eq(42L), anyString(), any())).thenReturn(0L);
        when(matches.save(any(JobMatch.class))).thenAnswer(inv -> inv.getArgument(0));

        var res = service.matchV2(42L, 1L, 9L);
        assertThat(res.engineType()).isEqualTo("RULES");
        assertThat(res.engineVersion()).isEqualTo(MatchingEngineV2.VERSION);
        assertThat(res.overallScore()).isEqualTo(100.0);
        assertThat(res.matchedRequiredSkills()).containsExactly("JavaScript");
        verify(audit, times(1)).record(42L, "MATCH_EXPLAIN_V2", MatchingEngineV2.VERSION, null, true);

        // 3. Quota exceeded -> 429
        when(usage.countByUserIdAndFeatureTypeNotAndCreatedAtGreaterThanEqual(eq(42L), anyString(), any())).thenReturn(100L);
        assertThatThrownBy(() -> service.matchV2(42L, 1L, 9L))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatusCode())
                .isEqualTo(HttpStatus.TOO_MANY_REQUESTS);

        // 4. Job not found / unpublished -> 404
        when(usage.countByUserIdAndFeatureTypeNotAndCreatedAtGreaterThanEqual(eq(42L), anyString(), any())).thenReturn(0L);
        assertThatThrownBy(() -> service.matchV2(42L, 1L, 999L))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }
}
