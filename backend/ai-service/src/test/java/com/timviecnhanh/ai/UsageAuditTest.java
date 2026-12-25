package com.timviecnhanh.ai;
import com.timviecnhanh.ai.repository.UsageRepository;
import com.timviecnhanh.ai.service.UsageAudit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:aiaudit;MODE=MySQL;DB_CLOSE_DELAY=-1","spring.datasource.driver-class-name=org.h2.Driver","spring.jpa.hibernate.ddl-auto=create-drop","spring.flyway.enabled=false","app.ai.mode=RULES","app.security.trust-gateway-headers=true","JWT_SECRET=test-secret-at-least-32-characters-long"})
class UsageAuditTest {
    @Autowired UsageAudit audit;
    @Autowired UsageRepository usage;
    @Autowired PlatformTransactionManager transactions;
    @Test void failedProviderAttemptRemainsAuditedAfterBusinessRollback() {
        var transaction=new TransactionTemplate(transactions);
        assertThatThrownBy(() -> transaction.execute(status -> {
            audit.record(42L,"CV_PARSE","OLLAMA:local",null,false);
            throw new IllegalStateException("Rollback the business operation");
        })).isInstanceOf(IllegalStateException.class);
        var logs=usage.findAll(); assertThat(logs).hasSize(1);
        assertThat(logs.get(0).getStatus()).isEqualTo("ERROR");
        assertThat(logs.get(0).getErrorCode()).isEqualTo("GENERATION_FAILED");
        assertThat(logs.get(0).getEstimatedCostUsd()).isEqualByComparingTo("0");
    }
}
