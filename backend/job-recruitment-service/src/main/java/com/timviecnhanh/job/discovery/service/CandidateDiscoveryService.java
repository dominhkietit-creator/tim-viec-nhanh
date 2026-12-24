package com.timviecnhanh.job.discovery.service;

import com.timviecnhanh.job.client.dto.CvSummaryDTO;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.discovery.dto.response.CandidateAccessLogResponse;
import com.timviecnhanh.job.discovery.dto.response.CandidateDiscoveryResponse;

/**
 * Dịch vụ nghiệp vụ Candidate Discovery (UC-04) kèm kiểm soát xác minh doanh nghiệp,
 * hạn mức gói B2B, chống crawl và nhật ký kiểm toán {@code candidate_access_logs}.
 */
public interface CandidateDiscoveryService {

    /**
     * Nhà tuyển dụng đã xác minh tìm kiếm danh sách ứng viên ẩn danh (không trả PII).
     */
    CandidateDiscoveryResponse discoverCandidates(
            Long recruiterUserId,
            String position,
            String location,
            String workType,
            String skill,
            int page,
            int size,
            String clientIp);

    default CandidateDiscoveryResponse discoverCandidates(
            Long recruiterUserId,String keyword,String position,String location,String workType,
            String education,Boolean openToWork,String skillId,String sort,
            int page,int size,String clientIp) {
        return discoverCandidates(recruiterUserId,position,location,workType,
                skillId,page,size,clientIp);
    }

    /**
     * Nhà tuyển dụng đã xác minh xem tóm tắt CV của ứng viên ẩn danh và ghi log {@code VIEW_CV}.
     */
    CvSummaryDTO viewCandidateCvSummary(Long recruiterUserId, Long candidateId, Long cvId, String clientIp);

    /**
     * Admin xem nhật ký truy cập hồ sơ ứng viên để kiểm toán và phát hiện hành vi bất thường.
     */
    PageResponse<CandidateAccessLogResponse> listAccessLogsForAdmin(Long recruiterId, int page, int size);
}
