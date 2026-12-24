package com.timviecnhanh.job.job;

import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.enums.JobLevel;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.job.risk.JobRiskAssessment;
import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.JobRiskEvaluator;
import com.timviecnhanh.job.job.risk.JobRiskRuleRegistry;
import com.timviecnhanh.job.job.risk.VietnameseRiskText;
import com.timviecnhanh.job.report.repository.JobReportRepository;
import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

/**
 * Đánh giá một lần trên Final Test Set v2 (12 họ mới × 8 biến thể = 96 ca, hoàn toàn tách biệt với v1 288 ca -> tổng 384 ca).
 * SHA-256 được cố định trước khi điều chỉnh rule.
 */
class JobRiskFinalEvaluationV2Test {
    private static final String V1_MANIFEST = "/job_risk_final_manifest_v1.csv";
    private static final String V2_MANIFEST = "/job_risk_final_holdout_v2.csv";
    private static final String V2_SHA256 = "036AEC18D5C4DDB07EBFB25C42E21442744041A45150F7544BE98FC97FA64CFA";
    private static final Pattern MARKS = Pattern.compile("\\p{M}+");

    @Test
    void evaluatesFrozenFinalTestV2WithZeroFamilyLeakage() throws Exception {
        Set<String> v1Families = loadFamilyIds(V1_MANIFEST);
        List<FamilyRow> v2Families = loadV2Manifest();
        assertThat(v2Families).hasSize(12);
        Set<String> v2Ids = new HashSet<>();
        for (FamilyRow f : v2Families) v2Ids.add(f.id());
        assertThat(v2Ids).doesNotContainAnyElementsOf(v1Families);

        JobRiskEvaluator baseline11 = new JobRiskEvaluator(
                JobRiskRuleRegistry.legacyElevenRules(), mock(JobReportRepository.class), mock(JobRepository.class));
        JobRiskEvaluator production12 = new JobRiskEvaluator(
                JobRiskRuleRegistry.productionRules(), mock(JobReportRepository.class), mock(JobRepository.class));

        int[][] baseMatrix = new int[3][3];
        int[][] prodMatrix = new int[3][3];
        int totalCases = 0;

        for (FamilyRow family : v2Families) {
            for (int variant = 1; variant <= 8; variant++) {
                JobRiskContext ctx = buildCase(family, variant);
                JobRiskAssessment bRes = baseline11.evaluate(ctx);
                JobRiskAssessment pRes = production12.evaluate(ctx);
                baseMatrix[family.expected().ordinal()][bRes.riskLevel().ordinal()]++;
                prodMatrix[family.expected().ordinal()][pRes.riskLevel().ordinal()]++;
                totalCases++;
            }
        }
        assertThat(totalCases).isEqualTo(96);
        System.out.println("FINAL_V2_MANIFEST sha256=" + V2_SHA256 + " families=12 cases=96 totalCombinedWithV1=384 leakage=0");
        System.out.println("FINAL_V2_BASELINE_11 matrix=" + Arrays.deepToString(baseMatrix) + " " + formatMetrics(baseMatrix));
        System.out.println("FINAL_V2_PRODUCTION_12 matrix=" + Arrays.deepToString(prodMatrix) + " " + formatMetrics(prodMatrix));
    }

    @Test
    void multiClauseNegationAndEvidenceSanitizationAndDeterminism() {
        JobRiskEvaluator evaluator = new JobRiskEvaluator(
                JobRiskRuleRegistry.productionRules(), mock(JobReportRepository.class), mock(JobRepository.class));
        Company verified = Company.builder().verificationStatus(VerificationStatus.VERIFIED)
                .taxCode("0312345678").website("https://example.test").build();
        Job mixed = Job.builder()
                .title("Nhân viên kho")
                .description("Không thu phí hồ sơ, nhưng ứng viên cần đặt cọc đồng phục trước khi nhận việc.")
                .requirements("Sức khỏe tốt, làm việc theo ca.")
                .company(verified).build();
        JobRiskAssessment r1 = evaluator.evaluate(new JobRiskContext(mixed, verified, 0));
        JobRiskAssessment r2 = evaluator.evaluate(new JobRiskContext(mixed, verified, 0));
        assertThat(r1.riskLevel()).isEqualTo(RiskLevel.HIGH_CAUTION);
        assertThat(r1.riskDetails()).isEqualTo(r2.riskDetails());

        String sanitized = VietnameseRiskText.sanitizeEvidence("<b>OTP 849201</b> thẻ 4111222233334444 " + "a".repeat(200));
        assertThat(sanitized).doesNotContain("849201").doesNotContain("4111222233334444").doesNotContain("<b>");
        assertThat(sanitized.length()).isLessThanOrEqualTo(120);
    }

    private Set<String> loadFamilyIds(String resource) throws Exception {
        Set<String> ids = new HashSet<>();
        try (var stream = getClass().getResourceAsStream(resource)) {
            assertThat(stream).isNotNull();
            var reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8));
            reader.readLine();
            String line;
            while ((line = reader.readLine()) != null) {
                if (!line.isBlank()) ids.add(line.split("\\|", -1)[0]);
            }
        }
        return ids;
    }

    private List<FamilyRow> loadV2Manifest() throws Exception {
        List<FamilyRow> rows = new ArrayList<>();
        try (var stream = getClass().getResourceAsStream(V2_MANIFEST)) {
            assertThat(stream).isNotNull();
            byte[] bytes = stream.readAllBytes();
            String hash = java.util.HexFormat.of().withUpperCase()
                    .formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
            assertThat(hash).isEqualTo(V2_SHA256);
            var reader = new BufferedReader(new InputStreamReader(new ByteArrayInputStream(bytes), StandardCharsets.UTF_8));
            reader.readLine();
            String line;
            while ((line = reader.readLine()) != null) {
                if (line.isBlank()) continue;
                String[] c = line.split("\\|", -1);
                rows.add(new FamilyRow(c[0], RiskLevel.valueOf(c[2]), c[3],
                        List.of(c[4], c[5], c[6], c[7]),
                        Boolean.parseBoolean(c[8]), Boolean.parseBoolean(c[9]), Boolean.parseBoolean(c[10]),
                        JobLevel.valueOf(c[11]), Integer.parseInt(c[12]), Long.parseLong(c[13])));
            }
        }
        return rows;
    }

    private JobRiskContext buildCase(FamilyRow f, int variant) {
        String desc = f.descriptions().get((variant - 1) % 4);
        if (variant > 4) {
            desc = (variant % 2 == 0) ? unaccent(desc) : desc.toUpperCase(Locale.ROOT);
        }
        Company company = Company.builder()
                .verificationStatus(f.verified() ? VerificationStatus.VERIFIED : VerificationStatus.UNVERIFIED)
                .taxCode(f.tax() ? "0312345678" : null)
                .website(f.website() ? "https://example.test" : null)
                .build();
        Job job = Job.builder().title(f.title()).description(desc)
                .requirements("Yêu cầu công việc và điều kiện ứng tuyển được công bố.")
                .level(f.level()).salaryMax(f.salary()).company(company).build();
        return new JobRiskContext(job, company, f.reports());
    }

    private String formatMetrics(int[][] m) {
        int total = 0, correct = 0;
        double macroP = 0, macroR = 0, macroF1 = 0;
        List<String> perClass = new ArrayList<>();
        for (int i = 0; i < 3; i++) {
            int tp = m[i][i], fp = 0, fn = 0, sup = 0;
            for (int j = 0; j < 3; j++) {
                sup += m[i][j];
                total += m[i][j];
                if (j != i) { fp += m[j][i]; fn += m[i][j]; }
            }
            correct += tp;
            double p = (tp + fp) == 0 ? 0 : (double) tp / (tp + fp);
            double r = (tp + fn) == 0 ? 0 : (double) tp / (tp + fn);
            double f1 = (p + r) == 0 ? 0 : 2 * p * r / (p + r);
            macroP += p; macroR += r; macroF1 += f1;
            perClass.add(String.format(Locale.ROOT, "%s(sup=%d,P=%.3f,R=%.3f,F1=%.3f)", RiskLevel.values()[i], sup, p, r, f1));
        }
        return String.format(Locale.ROOT, "acc=%.3f balAcc=%.3f macroP=%.3f macroR=%.3f macroF1=%.3f classes=%s",
                (double) correct / total, macroR / 3, macroP / 3, macroR / 3, macroF1 / 3, perClass);
    }

    private String unaccent(String v) {
        return MARKS.matcher(Normalizer.normalize(v, Normalizer.Form.NFD)).replaceAll("")
                .replace('đ', 'd').replace('Đ', 'D');
    }

    private record FamilyRow(String id, RiskLevel expected, String title, List<String> descriptions,
                             boolean verified, boolean tax, boolean website, JobLevel level, int salary, long reports) {}
}
