package com.example.authuser.repository;
import com.example.authuser.entity.CandidateProject;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface CandidateProjectRepository extends JpaRepository<CandidateProject,Long> {
    List<CandidateProject> findByUserIdOrderByDisplayOrderAscIdAsc(Long userId);
    Optional<CandidateProject> findByIdAndUserId(Long id,Long userId);
}
