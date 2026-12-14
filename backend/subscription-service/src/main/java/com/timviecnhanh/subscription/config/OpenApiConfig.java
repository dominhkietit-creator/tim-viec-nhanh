package com.timviecnhanh.subscription.config;

import com.timviecnhanh.subscription.common.security.SecurityConstants;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Cấu hình OpenAPI / Swagger UI cho subscription-service.
 * Khai báo sẵn các header {@code X-User-Id}, {@code X-User-Role} và {@code X-Internal-Token}
 * để nhóm Frontend và QA có thể gọi thử trực tiếp trên giao diện Swagger.
 */
@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI subscriptionOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("Tìm Việc Nhanh — Subscription Service API")
                        .version("1.0.0")
                        .description("Dịch vụ quản lý gói dịch vụ Free/Pro/B2B, kiểm tra hạn mức tính năng, "
                                + "AI Credits và đối soát thanh toán qua Webhook."))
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
