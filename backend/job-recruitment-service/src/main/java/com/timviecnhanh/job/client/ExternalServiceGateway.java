package com.timviecnhanh.job.client;

import com.timviecnhanh.job.client.dto.CandidateContactDTO;
import com.timviecnhanh.job.client.dto.CvSummaryDTO;
import com.timviecnhanh.job.client.dto.DiscoverableCandidateDTO;
import com.timviecnhanh.job.client.dto.SubscriptionQuotaDTO;
import com.timviecnhanh.job.client.dto.CvSnapshotDTO;

import java.util.List;
import java.util.Map;

/**
 * Cổng giao tiếp thống nhất với các microservice nội bộ ({@code subscription-service},
 * {@code auth-user-service}, {@code cv-service}).
 * <p>
 * Tách interface giúp:
 * <ul>
 *     <li>Môi trường tích hợp/production dùng {@link FeignExternalServiceGateway} gọi HTTP thật kèm fallback 503.</li>
 *     <li>Môi trường chạy độc lập ({@code --spring.profiles.active=dev,dev-stub}) dùng
 *     {@link StubExternalServiceGateway} trả dữ liệu giả lập sát thực tế mà không cần bật 3 service kia.</li>
 * </ul>
 */
public interface ExternalServiceGateway {

    /**
     * Tra cứu hạn mức gói B2B hiện tại của Nhà tuyển dụng từ {@code subscription-service}.
     */
    SubscriptionQuotaDTO getRecruiterQuota(Long recruiterUserId);

    /**
     * Lấy danh sách ứng viên ẩn danh đã bật đồng ý ({@code consent_recruiter_discovery = true})
     * từ {@code auth-user-service}.
     */
    List<DiscoverableCandidateDTO> searchDiscoverableCandidates(
            String position, String location, String workType, String skill, int page, int size);

    com.timviecnhanh.job.client.dto.CandidateDiscoveryPageDTO searchDiscoverableCandidates(
            String keyword,String position,String location,String workType,String education,
            Boolean openToWork,String skillId,String sort,int page,int size);

    /**
     * Truy xuất thông tin liên hệ thực (PII) của ứng viên từ {@code auth-user-service}.
     * Chỉ được gọi sau khi đã xác minh ứng viên chấp nhận lời mời ({@code ACCEPTED}).
     */
    CandidateContactDTO getCandidateContact(Long candidateUserId);

    Map<Long,String> getCandidateNames(List<Long> candidateUserIds);

    /**
     * Lấy thông tin tóm tắt CV từ {@code cv-service}.
     */
    CvSummaryDTO getCvSummary(Long cvId);

    Map<Long,Long> primaryCvIds(List<Long> userIds);

    boolean ownsCv(Long userId, Long cvId);

    CvSnapshotDTO getCvSnapshot(Long cvId, Long candidateUserId, Integer expectedVersion);

    default byte[] downloadCvFile(Long cvId) {
        return null;
    }

    default byte[] downloadApplicationPdf(Long cvId, Long candidateUserId) {
        return null;
    }
}
