package com.timviecnhanh.job.skill.dto.request;

import com.timviecnhanh.job.skill.enums.SkillCategory;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Dữ liệu đầu vào khi Admin cập nhật kỹ năng trong từ điển ({@code PUT /api/admin/skills/{id}}).
 */
public record UpdateSkillRequest(
        @NotBlank(message = "Tên kỹ năng không được để trống")
        @Size(max = 100, message = "Tên kỹ năng tối đa 100 ký tự")
        String name,

        @NotNull(message = "Nhóm kỹ năng (category) không được để trống")
        SkillCategory category,

        @Size(max = 30, message = "Tối đa 30 từ đồng nghĩa cho mỗi kỹ năng")
        List<@NotBlank(message = "Từ đồng nghĩa không được rỗng") @Size(max = 100) String> aliases
) {
}
