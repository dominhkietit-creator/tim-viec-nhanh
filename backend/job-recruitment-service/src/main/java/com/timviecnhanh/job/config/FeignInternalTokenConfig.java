package com.timviecnhanh.job.config;

import com.timviecnhanh.job.common.security.SecurityConstants;
import feign.RequestInterceptor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Cấu hình OpenFeign tự động đính kèm header {@code X-Internal-Token}
 * cho mọi lời gọi nội bộ sang {@code subscription-service}, {@code auth-user-service} và {@code cv-service}.
 */
@Configuration
public class FeignInternalTokenConfig {

    @Bean
    public RequestInterceptor internalTokenRequestInterceptor(
            @Value("${app.security.internal-token}") String internalToken) {
        return template -> template.header(SecurityConstants.HEADER_INTERNAL_TOKEN, internalToken);
    }
}
