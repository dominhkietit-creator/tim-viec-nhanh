package com.timviecnhanh.cv;

import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import java.sql.DriverManager;
import static org.assertj.core.api.Assertions.*;

/** SQL smoke check; production dialect still requires a MySQL integration run. */
class SchemaTest {
    @Test void createsSchemaAndSeedsTemplates() throws Exception {
        try(var connection=DriverManager.getConnection("jdbc:h2:mem:cvschema;MODE=MySQL","sa","")) {
            ScriptUtils.executeSqlScript(connection,new ClassPathResource("db/migration/V1__init_cv_schema.sql"));
            ScriptUtils.executeSqlScript(connection,new ClassPathResource("db/migration/V2__seed_cv_templates.sql"));
            try(var statement=connection.createStatement();var rows=statement.executeQuery("select count(*) from cv_templates")) {
                rows.next(); assertThat(rows.getInt(1)).isEqualTo(3);
            }
        }
    }
}
