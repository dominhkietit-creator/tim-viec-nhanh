package com.timviecnhanh.job.common.exception;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

/**
 * Bảng mã lỗi chuẩn của job-recruitment-service (tiền tố {@code JOB_}).
 */
@Getter
@RequiredArgsConstructor
public enum ErrorCode {

    // Xác thực & phân quyền
    UNAUTHORIZED("JOB_401", HttpStatus.UNAUTHORIZED, "Bạn cần đăng nhập để thực hiện thao tác này"),
    FORBIDDEN("JOB_403", HttpStatus.FORBIDDEN, "Bạn không có quyền truy cập hoặc thao tác trên tài nguyên này"),
    INTERNAL_TOKEN_INVALID("JOB_401_INTERNAL", HttpStatus.UNAUTHORIZED, "Token xác thực nội bộ không hợp lệ"),

    // Dữ liệu đầu vào
    VALIDATION_ERROR("JOB_400_VALIDATION", HttpStatus.BAD_REQUEST, "Dữ liệu đầu vào không hợp lệ"),
    INVALID_REQUEST("JOB_400_REQUEST", HttpStatus.BAD_REQUEST, "Yêu cầu không hợp lệ"),

    // Không tìm thấy tài nguyên
    RESOURCE_NOT_FOUND("JOB_404", HttpStatus.NOT_FOUND, "Không tìm thấy tài nguyên yêu cầu"),
    SKILL_NOT_FOUND("JOB_404_SKILL", HttpStatus.NOT_FOUND, "Không tìm thấy kỹ năng trong từ điển"),
    COMPANY_NOT_FOUND("JOB_404_COMPANY", HttpStatus.NOT_FOUND, "Không tìm thấy thông tin doanh nghiệp"),
    JOB_NOT_FOUND("JOB_404_JOB", HttpStatus.NOT_FOUND, "Không tìm thấy tin tuyển dụng"),
    REPORT_NOT_FOUND("JOB_404_REPORT", HttpStatus.NOT_FOUND, "Không tìm thấy báo cáo tin tuyển dụng"),
    APPLICATION_NOT_FOUND("JOB_404_APPLICATION", HttpStatus.NOT_FOUND, "Không tìm thấy đơn ứng tuyển"),
    CV_NOT_FOUND("JOB_404_CV", HttpStatus.NOT_FOUND, "Không tìm thấy CV ứng tuyển"),
    INVITATION_NOT_FOUND("JOB_404_INVITATION", HttpStatus.NOT_FOUND, "Không tìm thấy lời mời ứng tuyển"),

    // Xung đột & quy tắc nghiệp vụ (FR-05, FR-06, UC-04)
    CONFLICT("JOB_409", HttpStatus.CONFLICT, "Dữ liệu bị trùng lặp hoặc xung đột"),
    CV_VERSION_CONFLICT("JOB_409_CV_VERSION", HttpStatus.CONFLICT, "Phiên bản CV đã thay đổi; hãy xem lại trước khi ứng tuyển"),
    INVALID_STATE_TRANSITION("JOB_409_STATE", HttpStatus.CONFLICT, "Không thể chuyển trạng thái không hợp lệ"),
    DUPLICATE_APPLICATION("JOB_409_DUPLICATE_APPLY", HttpStatus.CONFLICT, "Bạn đã nộp hồ sơ vào tin tuyển dụng này rồi"),
    DUPLICATE_INVITATION("JOB_409_DUPLICATE_INVITE", HttpStatus.CONFLICT, "Bạn đã gửi lời mời cho ứng viên này ở vị trí này rồi"),
    DUPLICATE_OPEN_REPORT("JOB_409_DUPLICATE_REPORT", HttpStatus.CONFLICT, "Bạn đã có báo cáo đang chờ xử lý cho tin tuyển dụng này"),
    JOB_NOT_ACCEPTING_APPLICATIONS("JOB_422_JOB_CLOSED", HttpStatus.UNPROCESSABLE_ENTITY, "Tin tuyển dụng chưa công khai hoặc đã hết hạn nộp hồ sơ"),
    COMPANY_NOT_VERIFIED("JOB_403_COMPANY_UNVERIFIED", HttpStatus.FORBIDDEN, "Doanh nghiệp cần hoàn tất xác minh pháp nhân trước khi dùng Candidate Discovery"),
    DISCOVERY_FEATURE_NOT_INCLUDED("JOB_403_DISCOVERY_FEATURE", HttpStatus.FORBIDDEN, "Gói dịch vụ hiện tại không bao gồm Candidate Discovery"),
    DISCOVERY_QUOTA_EXCEEDED("JOB_403_DISCOVERY_QUOTA", HttpStatus.FORBIDDEN, "Bạn đã sử dụng hết lượt xem hồ sơ ứng viên của gói B2B trong tháng"),
    SUBSCRIPTION_EXPIRED("JOB_403_SUBSCRIPTION_EXPIRED", HttpStatus.FORBIDDEN, "Gói dịch vụ đã hết hạn"),
    DISCOVERY_ACCESS_DENIED("JOB_403_DISCOVERY_ACCESS", HttpStatus.FORBIDDEN, "Tài khoản chưa đủ điều kiện sử dụng Candidate Discovery"),
    DISCOVERY_SKILL_FILTER_UNAVAILABLE("JOB_422_DISCOVERY_SKILL", HttpStatus.UNPROCESSABLE_ENTITY,
            "Bộ lọc skillId chưa được hỗ trợ vì dữ liệu kỹ năng chưa có nguồn batch nội bộ đáng tin cậy"),
    JOB_POSTING_QUOTA_EXCEEDED("JOB_403_POSTING_QUOTA", HttpStatus.FORBIDDEN, "Bạn đã đạt giới hạn số tin tuyển dụng đang hoạt động của gói dịch vụ hiện tại"),
    DISCOVERY_RATE_LIMIT_EXCEEDED("JOB_429_RATE_LIMIT", HttpStatus.TOO_MANY_REQUESTS, "Phát hiện tần suất xem hồ sơ bất thường, vui lòng thử lại sau"),
    CONTACT_NOT_SHARED("JOB_403_CONTACT_LOCKED", HttpStatus.FORBIDDEN, "Thông tin liên hệ chỉ được mở khóa khi ứng viên chấp nhận lời mời"),

    // Lỗi giao tiếp dịch vụ ngoài & hệ thống
    SUBSCRIPTION_SERVICE_UNAVAILABLE("JOB_503_SUBSCRIPTION", HttpStatus.SERVICE_UNAVAILABLE, "Dịch vụ gói dịch vụ tạm thời không khả dụng"),
    UPSTREAM_SERVICE_UNAVAILABLE("JOB_503_UPSTREAM", HttpStatus.SERVICE_UNAVAILABLE, "Dịch vụ nội bộ liên quan tạm thời không phản hồi"),
    INTERNAL_SERVER_ERROR("JOB_500", HttpStatus.INTERNAL_SERVER_ERROR, "Lỗi hệ thống nội bộ, vui lòng thử lại sau");

    private final String code;
    private final HttpStatus httpStatus;
    private final String defaultMessage;
}
