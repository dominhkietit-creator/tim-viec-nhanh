package com.example.authuser.repository;
import com.example.authuser.entity.CandidateEducation;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface CandidateEducationRepository extends JpaRepository<CandidateEducation,Long> {
    List<CandidateEducation> findByUserIdOrderByDisplayOrderAscIdAsc(Long userId);
    Optional<CandidateEducation> findByIdAndUserId(Long id,Long userId);
}
