package com.timviecnhanh.job.application.service;

import com.timviecnhanh.job.application.dto.request.ApplyJobRequest;
import com.timviecnhanh.job.application.dto.request.UpdateApplicationStatusRequest;
import com.timviecnhanh.job.application.dto.response.ApplicationResponse;
import com.timviecnhanh.job.common.dto.PageResponse;

/**
 * Dịch vụ nghiệp vụ quản lý quy trình ứng tuyển và xử lý hồ sơ ứng tuyển (FR-06).
 */
public interface ApplicationService {

    /**
     * Ứng viên nộp hồ sơ vào tin tuyển dụng đang công khai và còn hạn.
     */
    ApplicationResponse applyToJob(Long jobId, Long candidateUserId, ApplyJobRequest request);

    /**
     * Ứng viên xem danh sách các đơn ứng tuyển của chính mình (phân trang).
     */
    PageResponse<ApplicationResponse> listMyApplications(Long candidateUserId, int page, int size);

    /**
     * Ứng viên rút đơn ứng tuyển của chính mình (chỉ cho phép khi đang {@code PENDING} hoặc {@code REVIEWED}).
     */
    ApplicationResponse withdrawApplication(Long applicationId, Long candidateUserId);

    /**
     * Nhà tuyển dụng xem danh sách hồ sơ ứng tuyển vào tin tuyển dụng do chính mình đăng.
     */
    PageResponse<ApplicationResponse> listJobApplicationsForRecruiter(Long jobId, Long recruiterUserId, int page, int size);

    /**
     * Nhà tuyển dụng chuyển trạng thái đơn ứng tuyển theo máy trạng thái Mục 4.3.
     */
    ApplicationResponse updateApplicationStatusByRecruiter(Long applicationId, Long recruiterUserId, UpdateApplicationStatusRequest request);
}
