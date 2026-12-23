package com.timviecnhanh.job.company.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Email;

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
        @Pattern(regexp = "^$|^https?://.*|^/api/companies/me/assets/[0-9]+/content$", message = "Đường dẫn logo không hợp lệ")
        String logoUrl,

        @Size(max = 100, message = "Lĩnh vực hoạt động tối đa 100 ký tự")
        String industry,

        @Size(max = 50, message = "Quy mô nhân sự tối đa 50 ký tự")
        String companySize,

        @Size(max = 255, message = "Địa chỉ trụ sở tối đa 255 ký tự")
        String address,

        @Size(max = 5000, message = "Giới thiệu công ty tối đa 5000 ký tự")
        String description,

        @Size(max = 500, message = "Đường dẫn ảnh bìa tối đa 500 ký tự")
        @Pattern(regexp = "^$|^https?://.*|^/api/companies/me/assets/[0-9]+/content$", message = "Ảnh bìa không hợp lệ")
        String coverImageUrl,

        @Size(max = 5000, message = "Mô tả văn hóa tối đa 5000 ký tự")
        String cultureDescription,

        @Size(max = 5000, message = "Mô tả phúc lợi tối đa 5000 ký tự")
        String benefitsDescription,

        @Size(max = 200, message = "Tên người đại diện tối đa 200 ký tự")
        String representativeName,

        @Size(max = 150, message = "Chức danh người đại diện tối đa 150 ký tự")
        String representativeTitle,

        @Size(max = 200, message = "Tên liên hệ tuyển dụng tối đa 200 ký tự")
        String recruitmentContactName,

        @Email(message = "Email liên hệ tuyển dụng không hợp lệ")
        @Size(max = 254, message = "Email liên hệ tuyển dụng tối đa 254 ký tự")
        String recruitmentContactEmail,

        @Pattern(regexp = "^$|^[+0-9() .-]{7,30}$", message = "Số điện thoại liên hệ không hợp lệ")
        String recruitmentContactPhone
) {
    public UpsertCompanyRequest(String name, String taxCode, String website, String logoUrl,
            String industry, String companySize, String address, String description) {
        this(name, taxCode, website, logoUrl, industry, companySize, address, description,
                null, null, null, null, null, null, null, null);
    }
}
