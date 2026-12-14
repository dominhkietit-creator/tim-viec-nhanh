package com.timviecnhanh.job.skill;

import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.skill.dto.request.CreateSkillRequest;
import com.timviecnhanh.job.skill.dto.request.UpdateSkillRequest;
import com.timviecnhanh.job.skill.dto.response.SkillResponse;
import com.timviecnhanh.job.skill.entity.Skill;
import com.timviecnhanh.job.skill.enums.SkillCategory;
import com.timviecnhanh.job.skill.mapper.SkillMapper;
import com.timviecnhanh.job.skill.repository.SkillRepository;
import com.timviecnhanh.job.skill.service.impl.SkillServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Sort;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;

/**
 * Kiểm thử đơn vị cho SkillServiceImpl (tìm kiếm theo tên/alias, chuẩn hóa internal, Admin CRUD).
 */
@ExtendWith(MockitoExtension.class)
class SkillServiceImplTest {

    @Mock
    private SkillRepository skillRepository;

    private SkillServiceImpl skillService;

    @BeforeEach
    void setUp() {
        skillService = new SkillServiceImpl(skillRepository, new SkillMapper());
    }

    @Test
    @DisplayName("Tìm kiếm kỹ năng khớp được cả từ đồng nghĩa (aliases) như 'React.js' -> 'ReactJS'")
    void searchSkillsShouldMatchByAlias() {
        Skill react = Skill.builder()
                .id(3L).name("ReactJS").normalizedName("reactjs")
                .category(SkillCategory.TECHNICAL).aliases(List.of("React", "React.js")).build();
        Skill java = Skill.builder()
                .id(1L).name("Java").normalizedName("java")
                .category(SkillCategory.TECHNICAL).aliases(List.of("JDK")).build();
        when(skillRepository.findAll(any(Sort.class))).thenReturn(List.of(java, react));

        List<SkillResponse> found = skillService.searchSkills("React.js", null);

        assertThat(found).hasSize(1);
        assertThat(found.get(0).normalizedName()).isEqualTo("reactjs");
    }

    @Test
    @DisplayName("Tra cứu nội bộ lookupInternal theo names ánh xạ chính xác tên thô và alias không trùng lặp")
    void lookupInternalByNamesShouldResolveAliasesWithoutDuplicates() {
        Skill spring = Skill.builder()
                .id(2L).name("Spring Boot").normalizedName("spring-boot")
                .category(SkillCategory.TECHNICAL).aliases(List.of("Spring", "Spring Framework")).build();
        Skill comm = Skill.builder()
                .id(7L).name("Giao tiếp").normalizedName("giao-tiep")
                .category(SkillCategory.SOFT_SKILL).aliases(List.of("Communication", "Kỹ năng giao tiếp")).build();
        when(skillRepository.findAll(any(Sort.class))).thenReturn(List.of(comm, spring));

        List<SkillResponse> resolved = skillService.lookupInternal(
                null, List.of("Spring Framework", "spring-boot", "Communication"));

        assertThat(resolved).hasSize(2);
        assertThat(resolved).extracting(SkillResponse::normalizedName)
                .containsExactlyInAnyOrder("spring-boot", "giao-tiep");
    }

    @Test
    @DisplayName("Admin tạo kỹ năng mới tự động sinh normalizedName và loại bỏ alias trùng")
    void createSkillShouldGenerateSlugAndDeduplicateAliases() {
        CreateSkillRequest req = new CreateSkillRequest(
                "Docker Compose", SkillCategory.TOOL, List.of("Docker", " Docker ", "Container"));
        when(skillRepository.existsByNormalizedName("docker-compose")).thenReturn(false);
        when(skillRepository.save(any(Skill.class))).thenAnswer(inv -> {
            Skill s = inv.getArgument(0);
            s.setId(20L);
            return s;
        });

        SkillResponse created = skillService.createSkill(req);

        assertThat(created.id()).isEqualTo(20L);
        assertThat(created.normalizedName()).isEqualTo("docker-compose");
        assertThat(created.aliases()).containsExactly("Docker", "Container");
    }

    @Test
    @DisplayName("Admin tạo kỹ năng trùng normalizedName bị chặn 409 CONFLICT")
    void createSkillShouldRejectDuplicateSlug() {
        CreateSkillRequest req = new CreateSkillRequest("Spring Boot!", SkillCategory.TECHNICAL, List.of());
        when(skillRepository.existsByNormalizedName("spring-boot")).thenReturn(true);

        assertThatThrownBy(() -> skillService.createSkill(req))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.CONFLICT);
    }

    @Test
    @DisplayName("Admin cập nhật kỹ năng và xử lý lỗi xóa kỹ năng đang được JD sử dụng")
    void updateAndDeleteSkillShouldHandleSuccessAndIntegrityViolation() {
        Skill existing = Skill.builder()
                .id(5L).name("MySQL").normalizedName("mysql")
                .category(SkillCategory.TECHNICAL).aliases(List.of("SQL")).build();
        when(skillRepository.findById(5L)).thenReturn(Optional.of(existing));
        when(skillRepository.findByNormalizedName("mysql")).thenReturn(Optional.of(existing));
        when(skillRepository.save(any(Skill.class))).thenAnswer(inv -> inv.getArgument(0));

        SkillResponse updated = skillService.updateSkill(5L,
                new UpdateSkillRequest("MySQL", SkillCategory.TECHNICAL, List.of("SQL", "MySQL 8")));
        assertThat(updated.aliases()).containsExactly("SQL", "MySQL 8");

        doThrow(new DataIntegrityViolationException("FK constraint")).when(skillRepository).flush();
        assertThatThrownBy(() -> skillService.deleteSkill(5L))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.CONFLICT);
    }
}
