package com.timviecnhanh.job.job.repository;

import com.timviecnhanh.job.job.entity.JobSkill;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/**
 * Repository truy vấn bảng liên kết kỹ năng của JD {@code job_skills}.
 */
public interface JobSkillRepository extends JpaRepository<JobSkill, Long> {

    @EntityGraph(attributePaths = "skill")
    List<JobSkill> findAllByJobId(Long jobId);

    @EntityGraph(attributePaths = "skill")
    List<JobSkill> findAllByJobIdIn(List<Long> jobIds);

    void deleteAllByJobId(Long jobId);
}
