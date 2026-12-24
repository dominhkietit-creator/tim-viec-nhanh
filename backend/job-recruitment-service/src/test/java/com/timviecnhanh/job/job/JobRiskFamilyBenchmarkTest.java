package com.timviecnhanh.job.job;

import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.enums.JobLevel;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.risk.JobRiskAssessment;
import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.JobRiskEvaluator;
import com.timviecnhanh.job.job.risk.rules.*;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.report.repository.JobReportRepository;
import java.io.BufferedReader;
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

/** Frozen family manifest v1: 24 families, 12 text variants per family, family-disjoint split. */
class JobRiskFamilyBenchmarkTest {
    private static final String MANIFEST = "/job_risk_final_manifest_v1.csv";
    private static final String MANIFEST_SHA256 = "EBA661C5B3FD1934F39D062E6EB5B300FFDEDD70066F060187ECFCCE63D09E7A";
    private static final Pattern MARKS = Pattern.compile("\\p{M}+");

    @Test void evaluatesFrozenManifestAndReportsCurrentEvaluatorMetrics() throws Exception {
        List<ManifestFamily> families = loadManifest();
        assertThat(families).hasSize(24);
        JobRiskEvaluator baseline = baselineEvaluator();
        JobRiskEvaluator current = currentEvaluator();

        Set<String> developmentFamilies = new HashSet<>();
        Set<String> holdoutFamilies = new HashSet<>();
        int[][] baselineDevelopment = new int[3][3];
        int[][] baselineHoldout = new int[3][3];
        int[][] currentDevelopment = new int[3][3];
        int[][] currentHoldout = new int[3][3];
        List<String> mismatches = new ArrayList<>();
        int development = 0;
        int holdout = 0;
        for (ManifestFamily family : families) {
            (family.split().equals("development") ? developmentFamilies : holdoutFamilies).add(family.id());
            for (int variant = 1; variant <= 12; variant++) {
                Case sample = createCase(family, variant);
                JobRiskAssessment baselineResult = baseline.evaluate(sample.context());
                JobRiskAssessment result = current.evaluate(sample.context());
                int[][] baselineMatrix = family.split().equals("development") ? baselineDevelopment : baselineHoldout;
                int[][] currentMatrix = family.split().equals("development") ? currentDevelopment : currentHoldout;
                baselineMatrix[index(family.expected())][index(baselineResult.riskLevel())]++;
                currentMatrix[index(family.expected())][index(result.riskLevel())]++;
                if (family.split().equals("development")) development++; else holdout++;
                if (family.expected() != result.riskLevel()) {
                    mismatches.add(sample.id() + "|" + family.split() + "|" + family.expected() + "|"
                            + result.riskLevel() + "|" + result.riskDetails().stream()
                            .map(detail -> detail.signalCode() + ":" + detail.score()).toList());
                }
            }
        }

        assertThat(development).isEqualTo(216);
        assertThat(holdout).isEqualTo(72);
        assertThat(developmentFamilies).hasSize(18);
        assertThat(holdoutFamilies).hasSize(6);
        assertThat(developmentFamilies).doesNotContainAnyElementsOf(holdoutFamilies);
        assertThat(holdoutClassCounts(families)).containsExactly(2, 2, 2);
        System.out.println("RISK_MANIFEST version=v1 sha256=" + MANIFEST_SHA256
                + " families=24 cases=288 development=216 holdout=72"
                + " holdoutClassFamilies=" + Arrays.toString(holdoutClassCounts(families)));
        System.out.println("RISK_BASELINE development=" + Arrays.deepToString(baselineDevelopment)
                + " metrics=" + metrics(baselineDevelopment) + " binary=" + binaryMetrics(baselineDevelopment));
        System.out.println("RISK_BASELINE finalHoldout=" + Arrays.deepToString(baselineHoldout)
                + " metrics=" + metrics(baselineHoldout) + " binary=" + binaryMetrics(baselineHoldout));
        System.out.println("RISK_CURRENT development=" + Arrays.deepToString(currentDevelopment)
                + " metrics=" + metrics(currentDevelopment) + " binary=" + binaryMetrics(currentDevelopment));
        System.out.println("RISK_CURRENT finalHoldout=" + Arrays.deepToString(currentHoldout)
                + " metrics=" + metrics(currentHoldout) + " binary=" + binaryMetrics(currentHoldout));
        System.out.println("RISK_CURRENT_MISMATCHES count=" + mismatches.size() + " rows=" + mismatches);
    }

    private List<ManifestFamily> loadManifest() throws Exception {
        List<ManifestFamily> result = new ArrayList<>();
        try (var stream = getClass().getResourceAsStream(MANIFEST)) {
            assertThat(stream).as("frozen manifest resource").isNotNull();
            byte[] manifestBytes = stream.readAllBytes();
            String actualHash = java.util.HexFormat.of().withUpperCase()
                    .formatHex(MessageDigest.getInstance("SHA-256").digest(manifestBytes));
            assertThat(actualHash).isEqualTo(MANIFEST_SHA256);
            var reader = new BufferedReader(new InputStreamReader(
                    new java.io.ByteArrayInputStream(manifestBytes), StandardCharsets.UTF_8));
            assertThat(reader.readLine()).isEqualTo("family|split|expected|title|description1|description2|description3|description4|verified|tax|website|level|salary|reports");
            String line;
            while ((line = reader.readLine()) != null) {
                if (line.isBlank()) continue;
                String[] columns = line.split("\\|", -1);
                assertThat(columns).as("manifest row " + line).hasSize(14);
                result.add(new ManifestFamily(columns[0], columns[1], RiskLevel.valueOf(columns[2]),
                        columns[3], List.of(columns[4], columns[5], columns[6], columns[7]),
                        Boolean.parseBoolean(columns[8]), Boolean.parseBoolean(columns[9]),
                        Boolean.parseBoolean(columns[10]), JobLevel.valueOf(columns[11]),
                        Integer.parseInt(columns[12]), Long.parseLong(columns[13])));
            }
        }
        return result;
    }

    private Case createCase(ManifestFamily family, int variant) {
        String description = family.descriptions().get((variant - 1) % family.descriptions().size());
        description = switch ((variant - 1) % 4) {
            case 1 -> unaccent(description);
            case 2 -> description.toUpperCase(Locale.ROOT);
            case 3 -> "  " + description.replace(" ", "   ") + "  ";
            default -> description;
        };
        Company company = Company.builder()
                .verificationStatus(family.verified() ? VerificationStatus.VERIFIED : VerificationStatus.UNVERIFIED)
                .taxCode(family.tax() ? "0312345678" : null)
                .website(family.website() ? "https://example.test" : null)
                .build();
        Job job = Job.builder().title(family.title()).description(description)
                .requirements("Yêu cầu nghề nghiệp và điều kiện làm việc được công bố.")
                .level(family.level()).salaryMax(family.salary()).company(company).build();
        return new Case(family.id() + "-" + String.format(Locale.ROOT, "%03d", variant),
                new JobRiskContext(job, company, family.reports()));
    }

    /** Test-only composition snapshot of the evaluator before 5.1A.2 tuning (11 rules). */
    private JobRiskEvaluator baselineEvaluator() {
        return new JobRiskEvaluator(
                com.timviecnhanh.job.job.risk.JobRiskRuleRegistry.legacyElevenRules(),
                mock(JobReportRepository.class), mock(JobRepository.class));
    }

    /** Production parity evaluator (12 rules via single canonical registry). */
    private JobRiskEvaluator currentEvaluator() {
        return new JobRiskEvaluator(
                com.timviecnhanh.job.job.risk.JobRiskRuleRegistry.productionRules(),
                mock(JobReportRepository.class), mock(JobRepository.class));
    }

    private int[] holdoutClassCounts(List<ManifestFamily> families) {
        int[] counts = new int[3];
        for (ManifestFamily family : families) if (family.split().equals("final-holdout")) counts[index(family.expected())]++;
        return counts;
    }

    private String metrics(int[][] matrix) {
        double macro = 0;
        List<String> classes = new ArrayList<>();
        int total = 0;
        int correct = 0;
        for (int i = 0; i < 3; i++) {
            int tp = matrix[i][i], fp = 0, fn = 0;
            for (int j = 0; j < 3; j++) {
                if (j != i) { fp += matrix[j][i]; fn += matrix[i][j]; }
                total += matrix[i][j];
            }
            correct += tp;
            double precision = ratio(tp, tp + fp), recall = ratio(tp, tp + fn);
            double f1 = ratio(2 * precision * recall, precision + recall);
            macro += f1;
            classes.add(RiskLevel.values()[i] + "(P=" + fmt(precision) + ",R=" + fmt(recall) + ",F1=" + fmt(f1) + ")");
        }
        return "accuracy=" + fmt(ratio(correct, total)) + " macroF1=" + fmt(macro / 3) + " classes=" + classes;
    }

    private String binaryMetrics(int[][] matrix) {
        int tp = matrix[1][1] + matrix[1][2] + matrix[2][1] + matrix[2][2];
        int fp = matrix[0][1] + matrix[0][2];
        int tn = matrix[0][0];
        int fn = matrix[1][0] + matrix[2][0];
        double precision = ratio(tp, tp + fp), recall = ratio(tp, tp + fn);
        return "TP=" + tp + ",FP=" + fp + ",TN=" + tn + ",FN=" + fn
                + ",precision=" + fmt(precision) + ",recall=" + fmt(recall)
                + ",F1=" + fmt(ratio(2 * precision * recall, precision + recall));
    }

    private double ratio(double numerator, double denominator) { return denominator == 0 ? 0 : numerator / denominator; }
    private String fmt(double value) { return String.format(Locale.ROOT, "%.3f", value); }
    private int index(RiskLevel level) { return level.ordinal(); }
    private String unaccent(String value) {
        return MARKS.matcher(Normalizer.normalize(value, Normalizer.Form.NFD)).replaceAll("")
                .replace('đ', 'd').replace('Đ', 'D');
    }

    private record ManifestFamily(String id, String split, RiskLevel expected, String title,
                                  List<String> descriptions, boolean verified, boolean tax, boolean website,
                                  JobLevel level, int salary, long reports) {}
    private record Case(String id, JobRiskContext context) {}
}
