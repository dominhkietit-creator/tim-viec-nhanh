package com.timviecnhanh.job.client.feign;

import com.timviecnhanh.job.client.dto.SubscriptionQuotaDTO;
import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.config.FeignInternalTokenConfig;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

/**
 * OpenFeign client gọi sang {@code subscription-service} (Port 8085) để tra cứu hạn mức gói B2B.
 */
@FeignClient(
        name = "subscription-service",
        url = "${app.services.subscription-url}",
        configuration = FeignInternalTokenConfig.class
)
public interface SubscriptionFeignClient {

    @GetMapping("/internal/subs/{userId}/quota")
    ApiResponse<SubscriptionQuotaDTO> getUserQuota(
            @PathVariable("userId") Long userId,
            @RequestParam(value = "role", required = false) String role);
}
