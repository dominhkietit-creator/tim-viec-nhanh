package com.timviecnhanh.job.job;

import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.JobRiskEvaluator;
import com.timviecnhanh.job.job.risk.rules.*;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.report.repository.JobReportRepository;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

class JobRiskEvaluatorPerformanceTest {
    private static final int WARMUP = 500;
    private static final int SAMPLES = 2000;

    @Test void warmedEvaluatorLatencyByDescriptionSize() {
        JobRiskEvaluator baseline = new JobRiskEvaluator(
                com.timviecnhanh.job.job.risk.JobRiskRuleRegistry.legacyElevenRules(),
                mock(JobReportRepository.class), mock(JobRepository.class));
        JobRiskEvaluator improved = new JobRiskEvaluator(
                com.timviecnhanh.job.job.risk.JobRiskRuleRegistry.productionRules(),
                mock(JobReportRepository.class), mock(JobRepository.class));
        for (int factor : List.of(1, 8, 40)) {
            JobRiskContext fixture = fixture(factor);
            measure("BASELINE_11", baseline, fixture);
            measure("PRODUCTION_12", improved, fixture);
        }
        // Long adversarial input (ReDoS resistance check: 15,000+ chars with repeated negation/keywords)
        JobRiskContext adversarial = adversarialFixture();
        long startNs = System.nanoTime();
        improved.evaluate(adversarial);
        long elapsedMs = (System.nanoTime() - startNs) / 1_000_000L;
        System.out.printf(java.util.Locale.ROOT,
                "RISK_EVALUATOR_REDOS_CHECK textChars=%d elapsedMs=%d%n",
                adversarial.job().getDescription().length(), elapsedMs);
        assertThat(elapsedMs).isLessThan(250L);
    }

    private void measure(String label, JobRiskEvaluator evaluator, JobRiskContext fixture) {
        for (int i = 0; i < WARMUP; i++) evaluator.evaluate(fixture);
        List<Long> nanos = new ArrayList<>(SAMPLES);
        for (int i = 0; i < SAMPLES; i++) {
            long start = System.nanoTime();
            evaluator.evaluate(fixture);
            nanos.add(System.nanoTime() - start);
        }
        nanos.sort(Comparator.naturalOrder());
        System.out.printf(java.util.Locale.ROOT,
                "RISK_EVALUATOR_PERF engine=%s textChars=%d warmup=%d samples=%d p50Us=%.3f p95Us=%.3f p99Us=%.3f%n",
                label, fixture.job().getDescription().length(), WARMUP, SAMPLES,
                percentileMicros(nanos, 0.50), percentileMicros(nanos, 0.95), percentileMicros(nanos, 0.99));
        assertThat(nanos).hasSize(SAMPLES);
    }

    private JobRiskContext adversarialFixture() {
        String repeated = "không cần đóng phí nhưng cần xem xét thông tin công việc chi tiết tại văn phòng ".repeat(200);
        Company company = Company.builder().verificationStatus(VerificationStatus.VERIFIED)
                .taxCode("0312345678").website("https://example.test").build();
        Job job = Job.builder().title("Backend Developer").description(repeated)
                .requirements("Java ".repeat(500)).company(company).build();
        return new JobRiskContext(job, company, 0);
    }

    private JobRiskContext fixture(int factor) {
        String description = "Java API developer; do not transfer money; work responsibilities are documented. ".repeat(factor);
        Company company = Company.builder().verificationStatus(VerificationStatus.VERIFIED)
                .taxCode("0312345678").website("https://example.test").build();
        Job job = Job.builder().title("Backend Developer").description(description)
                .requirements("Java and API experience").company(company).build();
        return new JobRiskContext(job, company, 0);
    }

    private double percentileMicros(List<Long> sorted, double percentile) {
        int index = Math.min(sorted.size() - 1, (int) Math.ceil(percentile * sorted.size()) - 1);
        return sorted.get(index) / 1000.0;
    }
}
