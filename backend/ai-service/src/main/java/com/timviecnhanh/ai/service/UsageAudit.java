package com.timviecnhanh.ai.service;
import com.timviecnhanh.ai.api.Contracts.Generation;
import com.timviecnhanh.ai.domain.AiUsageLog;
import com.timviecnhanh.ai.repository.UsageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

@Service @RequiredArgsConstructor
public class UsageAudit {
    private final UsageRepository logs;
    @Transactional(propagation=Propagation.REQUIRES_NEW)
    public void record(Long userId,String feature,String engine,Generation generation,boolean success) {
        AiUsageLog log=new AiUsageLog(); log.setUserId(userId); log.setFeatureType(feature); log.setModelName(engine);
        log.setStatus(success?"SUCCESS":"ERROR"); log.setErrorCode(success?null:"GENERATION_FAILED");
        if(generation!=null) { log.setPromptTokens(generation.promptTokens()); log.setCompletionTokens(generation.completionTokens()); }
        logs.save(log);
    }
}
