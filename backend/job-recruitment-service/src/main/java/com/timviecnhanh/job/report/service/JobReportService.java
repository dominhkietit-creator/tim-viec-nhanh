package com.timviecnhanh.job.report.service;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.report.dto.request.CreateJobReportRequest;
import com.timviecnhanh.job.report.dto.request.ResolveJobReportRequest;
import com.timviecnhanh.job.report.dto.response.JobReportResponse;
import com.timviecnhanh.job.report.enums.ReportStatus;

/**
 * Dịch vụ nghiệp vụ quản lý báo cáo tin tuyển dụng đáng ngờ (FR-05).
 */
public interface JobReportService {

    /**
     * Ứng viên gửi báo cáo cho một tin tuyển dụng đang công khai ({@code PUBLISHED}).
     * Tự động chống báo cáo trùng đang mở và kích hoạt tính lại chỉ báo rủi ro cho tin tuyển dụng.
     */
    JobReportResponse createReport(Long jobId, Long reporterUserId, CreateJobReportRequest request);

    /**
     * Admin xem danh sách báo cáo tin tuyển dụng (hỗ trợ lọc theo trạng thái và phân trang).
     */
    PageResponse<JobReportResponse> listReportsForAdmin(ReportStatus status, int page, int size);

    /**
     * Admin cập nhật trạng thái xử lý báo cáo, tùy chọn ẩn tin vi phạm và tính lại chỉ báo rủi ro.
     */
    JobReportResponse resolveReport(Long reportId, ResolveJobReportRequest request);
}
