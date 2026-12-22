package com.timviecnhanh.ai.repository;
import com.timviecnhanh.ai.domain.AiAccount;
import org.springframework.data.jpa.repository.*;
import java.util.*;
import org.springframework.data.repository.query.Param;
public interface AccountRepository extends JpaRepository<AiAccount,Long> {
@Modifying @Query(value="insert ignore into ai_accounts(user_id) values (:id)",nativeQuery=true)
void ensure(@Param("id") Long id);
@Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE) @Query("select a from AiAccount a where a.userId=:id")
Optional<AiAccount> lock(@Param("id") Long id);
}
