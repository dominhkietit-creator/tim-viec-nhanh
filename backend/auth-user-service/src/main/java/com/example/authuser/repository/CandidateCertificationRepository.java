package com.example.authuser.repository;
import com.example.authuser.entity.CandidateCertification;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface CandidateCertificationRepository extends JpaRepository<CandidateCertification,Long> {
    List<CandidateCertification> findByUserIdOrderByDisplayOrderAscIdAsc(Long userId);
    Optional<CandidateCertification> findByIdAndUserId(Long id,Long userId);
}
