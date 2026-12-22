package com.timviecnhanh.cv.repository;
import com.timviecnhanh.cv.domain.CvSkill;
import org.springframework.data.jpa.repository.*;
import java.util.*;
public interface SkillRepository extends JpaRepository<CvSkill, Long> {
List<CvSkill> findByCvIdOrderById(Long cvId);
void deleteByCvId(Long cvId);
}
