package com.timviecnhanh.job.job;

import com.timviecnhanh.job.job.risk.JobRiskRule;
import com.timviecnhanh.job.job.risk.JobRiskRuleRegistry;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.config.BeanDefinition;
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider;
import org.springframework.core.type.filter.AssignableTypeFilter;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Bảo đảm benchmark và production evaluator không bao giờ bị lệch danh sách rule.
 * Không cần kết nối database hoặc khởi động Spring Boot full context.
 */
class JobRiskBenchmarkParityTest {

    @Test
    void productionRegistryMustMatchEveryComponentRiskRuleOnClasspath() {
        var scanner = new ClassPathScanningCandidateComponentProvider(true);
        scanner.addIncludeFilter(new AssignableTypeFilter(JobRiskRule.class));
        Set<String> scannedComponentRules = scanner
                .findCandidateComponents("com.timviecnhanh.job.job.risk.rules")
                .stream()
                .map(BeanDefinition::getBeanClassName)
                .collect(Collectors.toSet());

        Set<String> registryRules = JobRiskRuleRegistry.productionRules()
                .stream()
                .map(rule -> rule.getClass().getName())
                .collect(Collectors.toSet());

        assertThat(scannedComponentRules).hasSize(12);
        assertThat(registryRules)
                .as("JobRiskRuleRegistry.productionRules() must match all @Component JobRiskRule beans")
                .containsExactlyInAnyOrderElementsOf(scannedComponentRules);
        assertThat(JobRiskRuleRegistry.productionRules()).hasSize(scannedComponentRules.size());
    }
}
