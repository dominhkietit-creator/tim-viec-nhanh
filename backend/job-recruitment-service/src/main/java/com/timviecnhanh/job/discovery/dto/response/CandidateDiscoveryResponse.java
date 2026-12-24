package com.timviecnhanh.job.discovery.dto.response;

import com.timviecnhanh.job.client.dto.DiscoverableCandidateDTO;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Kết quả tìm kiếm ứng viên ẩn danh cho Nhà tuyển dụng kèm thông tin hạn mức B2B tháng hiện tại (UC-04).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CandidateDiscoveryResponse {

    private String planCode;
    private int monthlyQuotaLimit;
    private long distinctCandidatesViewedThisMonth;
    private long remainingViewsThisMonth;
    private List<DiscoverableCandidateDTO> candidates;
    private Integer page;
    private Integer size;
    private Long totalElements;
    private Integer totalPages;
}
