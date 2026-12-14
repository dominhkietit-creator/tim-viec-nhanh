package com.timviecnhanh.job.company.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Dữ liệu đầu vào khi Nhà tuyển dụng khai báo hoặc cập nhật hồ sơ doanh nghiệp.
 */
public record UpsertCompanyRequest(
        @NotBlank(message = "Tên pháp nhân doanh nghiệp không được để trống")
        @Size(max = 200, message = "Tên doanh nghiệp tối đa 200 ký tự")
        String name,

        @Size(max = 30, message = "Mã số thuế tối đa 30 ký tự")
        @Pattern(regexp = "^$|^[0-9-]{10,20}$", message = "Mã số thuế chỉ gồm 10–20 chữ số hoặc dấu gạch ngang")
        String taxCode,

        @Size(max = 255, message = "Website tối đa 255 ký tự")
        @Pattern(regexp = "^$|^https?://.*", message = "Website phải bắt đầu bằng http:// hoặc https://")
        String website,

        @Size(max = 500, message = "Đường dẫn logo tối đa 500 ký tự")
        @Pattern(regexp = "^$|^https?://.*", message = "Đường dẫn logo phải bắt đầu bằng http:// hoặc https://")
        String logoUrl,

        @Size(max = 100, message = "Lĩnh vực hoạt động tối đa 100 ký tự")
        String industry,

        @Size(max = 50, message = "Quy mô nhân sự tối đa 50 ký tự")
        String companySize,

        @Size(max = 255, message = "Địa chỉ trụ sở tối đa 255 ký tự")
        String address,

        @Size(max = 5000, message = "Giới thiệu công ty tối đa 5000 ký tự")
        String description
) {
}
