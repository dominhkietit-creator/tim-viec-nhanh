package com.example.authuser.repository;
import com.example.authuser.entity.CandidateLanguage;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface CandidateLanguageRepository extends JpaRepository<CandidateLanguage,Long> {
    List<CandidateLanguage> findByUserIdOrderByDisplayOrderAscIdAsc(Long userId);
    Optional<CandidateLanguage> findByIdAndUserId(Long id,Long userId);
}
