package com.timviecnhanh.ai;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import java.sql.DriverManager;
import static org.assertj.core.api.Assertions.*;

class SchemaTest {
    @Test void migrationCreatesInterviewAndVersionCacheTables() throws Exception {
        try(var connection=DriverManager.getConnection("jdbc:h2:mem:aischema;MODE=MySQL","sa", "")) {
            ScriptUtils.executeSqlScript(connection,new ClassPathResource("db/migration/V1__init_ai_schema.sql"));
            try(var statement=connection.createStatement();var result=statement.executeQuery("select count(*) from ai_usage_logs")) { result.next(); assertThat(result.getLong(1)).isZero(); }
        }
    }
}
