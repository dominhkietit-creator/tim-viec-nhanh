package com.example.authuser.repository;
import com.example.authuser.entity.CandidateWorkExperience;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface CandidateWorkExperienceRepository extends JpaRepository<CandidateWorkExperience,Long> {
    List<CandidateWorkExperience> findByUserIdOrderByDisplayOrderAscIdAsc(Long userId);
    Optional<CandidateWorkExperience> findByIdAndUserId(Long id,Long userId);
}
