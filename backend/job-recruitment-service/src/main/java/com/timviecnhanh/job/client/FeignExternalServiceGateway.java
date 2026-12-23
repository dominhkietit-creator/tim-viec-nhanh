package com.timviecnhanh.job.client;

import com.timviecnhanh.job.client.dto.CandidateContactDTO;
import com.timviecnhanh.job.client.dto.CvSummaryDTO;
import com.timviecnhanh.job.client.dto.DiscoverableCandidateDTO;
import com.timviecnhanh.job.client.dto.SubscriptionQuotaDTO;
import com.timviecnhanh.job.client.feign.AuthUserFeignClient;
import com.timviecnhanh.job.client.feign.CvFeignClient;
import com.timviecnhanh.job.client.feign.SubscriptionFeignClient;
import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import feign.FeignException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Profile;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

/**
 * Cài đặt thật dùng OpenFeign để gọi sang {@code subscription-service}, {@code auth-user-service}
 * và {@code cv-service} (tự động kích hoạt khi KHÔNG bật profile {@code dev-stub}).
 * <p>
 * Toàn bộ lỗi kết nối/timeout/5xx từ service lân cận được chuẩn hóa sang
 * {@link ErrorCode#UPSTREAM_SERVICE_UNAVAILABLE} (HTTP 503) để tránh làm sập luồng chính.
 */
@Slf4j
@Component
@Profile("!dev-stub")
@RequiredArgsConstructor
public class FeignExternalServiceGateway implements ExternalServiceGateway {

    private final SubscriptionFeignClient subscriptionFeignClient;
    private final AuthUserFeignClient authUserFeignClient;
    private final CvFeignClient cvFeignClient;

    @Override
    public SubscriptionQuotaDTO getRecruiterQuota(Long recruiterUserId) {
        return execute("subscription-service",
                () -> subscriptionFeignClient.getUserQuota(recruiterUserId, "RECRUITER"),
                false);
    }

    @Override
    public List<DiscoverableCandidateDTO> searchDiscoverableCandidates(
            String position, String location, String workType, String skill, int page, int size) {
        List<DiscoverableCandidateDTO> data = execute("auth-user-service",
                () -> authUserFeignClient.getDiscoverableCandidates(position, location, workType, skill, page, size),
                true);
        return (data == null) ? Collections.emptyList() : data;
    }

    @Override
    public CandidateContactDTO getCandidateContact(Long candidateUserId) {
        return execute("auth-user-service",
                () -> authUserFeignClient.getCandidateContact(candidateUserId),
                false);
    }

    @Override
    public CvSummaryDTO getCvSummary(Long cvId) {
        return execute("cv-service",
                () -> cvFeignClient.getCvSummary(cvId),
                false);
    }

    @Override
    public Map<Long,Long> primaryCvIds(List<Long> userIds) {
        if (userIds.isEmpty()) return Map.of();
        Map<Long,Long> ids = execute("cv-service", () -> cvFeignClient.primaryIds(userIds), false);
        if (!userIds.containsAll(ids.keySet()) || ids.values().stream().anyMatch(id -> id == null || id <= 0)
                || ids.values().stream().distinct().count() != ids.size()) {
            throw new BusinessException(ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE, "Dữ liệu CV chính không hợp lệ");
        }
        return ids;
    }

    @Override
    public boolean ownsCv(Long userId, Long cvId) {
        return Boolean.TRUE.equals(execute("cv-service", () -> cvFeignClient.belongsTo(cvId, userId), false));
    }

    @Override
    public byte[] downloadCvFile(Long cvId) {
        try {
            ResponseEntity<byte[]> response = cvFeignClient.downloadCvFile(cvId);
            if (response == null || response.getBody() == null || response.getBody().length == 0) {
                throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy tệp PDF của CV này");
            }
            return response.getBody();
        } catch (BusinessException ex) {
            throw ex;
        } catch (FeignException.NotFound ex) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy tệp PDF của CV này");
        } catch (FeignException ex) {
            log.error("Lỗi HTTP {} khi tải tệp CV từ cv-service", ex.status());
            throw new BusinessException(ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE, "Dịch vụ cv-service tạm thời không phản hồi");
        } catch (RuntimeException ex) {
            log.error("Lỗi kết nối khi tải tệp CV từ cv-service: {}", ex.getMessage());
            throw new BusinessException(ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE, "Không thể kết nối tới dịch vụ cv-service");
        }
    }

    private <T> T execute(String serviceName, Supplier<ApiResponse<T>> call, boolean allowEmptyData) {
        try {
            ApiResponse<T> response = call.get();
            if (response == null || !response.isSuccess()) {
                log.warn("Dịch vụ nội bộ {} trả phản hồi không thành công: {}",
                        serviceName, response != null ? response.getCode() : "null");
                throw new BusinessException(ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE,
                        "Dịch vụ " + serviceName + " tạm thời không xử lý được yêu cầu");
            }
            if (!allowEmptyData && response.getData() == null) {
                throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                        "Không tìm thấy dữ liệu yêu cầu từ " + serviceName);
            }
            return response.getData();
        } catch (BusinessException ex) {
            throw ex;
        } catch (FeignException.NotFound ex) {
            log.info("Dịch vụ nội bộ {} trả 404 Not Found", serviceName);
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                    "Không tìm thấy dữ liệu liên quan tại " + serviceName);
        } catch (FeignException ex) {
            log.error("Lỗi HTTP {} khi gọi dịch vụ nội bộ {}", ex.status(), serviceName);
            throw new BusinessException(ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE,
                    "Dịch vụ " + serviceName + " tạm thời không phản hồi");
        } catch (RuntimeException ex) {
            log.error("Lỗi kết nối khi gọi dịch vụ nội bộ {}: {}", serviceName, ex.getMessage());
            throw new BusinessException(ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE,
                    "Không thể kết nối tới dịch vụ " + serviceName);
        }
    }
}
