package com.timviecnhanh.job.config;

import com.timviecnhanh.job.common.security.SecurityConstants;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Cấu hình OpenAPI / Swagger UI cho job-recruitment-service.
 */
@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI jobRecruitmentOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("Tìm Việc Nhanh — Job Recruitment Service API")
                        .version("1.0.0")
                        .description("Dịch vụ quản lý từ điển kỹ năng, xác minh doanh nghiệp, kho JD, "
                                + "chỉ báo rủi ro minh bạch, nộp hồ sơ ứng tuyển và Candidate Discovery."))
                .components(new Components()
                        .addSecuritySchemes("GatewayUserId", new SecurityScheme()
                                .type(SecurityScheme.Type.APIKEY)
                                .in(SecurityScheme.In.HEADER)
                                .name(SecurityConstants.HEADER_USER_ID)
                                .description("Mã người dùng (users.id) do API Gateway truyền xuống"))
                        .addSecuritySchemes("GatewayUserRole", new SecurityScheme()
                                .type(SecurityScheme.Type.APIKEY)
                                .in(SecurityScheme.In.HEADER)
                                .name(SecurityConstants.HEADER_USER_ROLE)
                                .description("Vai trò người dùng: CANDIDATE, RECRUITER hoặc ADMIN"))
                        .addSecuritySchemes("InternalToken", new SecurityScheme()
                                .type(SecurityScheme.Type.APIKEY)
                                .in(SecurityScheme.In.HEADER)
                                .name(SecurityConstants.HEADER_INTERNAL_TOKEN)
                                .description("Token bí mật dùng cho các endpoint /internal/**")));
    }
}
