package com.timviecnhanh.job.skill.service;

import com.timviecnhanh.job.skill.dto.request.CreateSkillRequest;
import com.timviecnhanh.job.skill.dto.request.UpdateSkillRequest;
import com.timviecnhanh.job.skill.dto.response.SkillResponse;
import com.timviecnhanh.job.skill.enums.SkillCategory;

import java.util.List;

/**
 * Giao diện nghiệp vụ quản lý và chuẩn hóa bộ từ điển kỹ năng (Bảng {@code skills}).
 */
public interface SkillService {

    /**
     * Tìm kiếm / gợi ý kỹ năng theo từ khóa (khớp cả tên chuẩn, {@code normalizedName} và {@code aliases})
     * và tùy chọn lọc theo nhóm kỹ năng.
     */
    List<SkillResponse> searchSkills(String keyword, SkillCategory category);

    /**
     * Lấy chi tiết một kỹ năng theo ID.
     */
    SkillResponse getById(Long id);

    /**
     * Tra cứu nội bộ cho {@code cv-service} theo danh sách ID hoặc ánh xạ từ danh sách tên thô (khớp alias).
     */
    List<SkillResponse> lookupInternal(List<Long> ids, List<String> names);

    /**
     * Thêm kỹ năng mới vào từ điển (chỉ Admin).
     */
    SkillResponse createSkill(CreateSkillRequest request);

    /**
     * Cập nhật kỹ năng (chỉ Admin).
     */
    SkillResponse updateSkill(Long id, UpdateSkillRequest request);

    /**
     * Xóa kỹ năng khỏi từ điển (chỉ Admin; chặn nếu đang được JD tham chiếu).
     */
    void deleteSkill(Long id);
}
