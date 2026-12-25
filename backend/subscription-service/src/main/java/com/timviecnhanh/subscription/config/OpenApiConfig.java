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
 * User APIs dùng Bearer access JWT; endpoint nội bộ dùng X-Internal-Token.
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
                        .addSecuritySchemes("BearerAuth", new SecurityScheme()
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")
                                .description("Chỉ access JWT; refresh token không dùng trong Authorization"))
                        .addSecuritySchemes("InternalToken", new SecurityScheme()
                                .type(SecurityScheme.Type.APIKEY)
                                .in(SecurityScheme.In.HEADER)
                                .name(SecurityConstants.HEADER_INTERNAL_TOKEN)
                                .description("Token bí mật dùng cho các endpoint /internal/**")));
    }
}
