package com.timviecnhanh.job.client.feign;

import com.timviecnhanh.job.client.dto.CvSummaryDTO;
import com.timviecnhanh.job.client.dto.CvSnapshotDTO;
import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.config.FeignInternalTokenConfig;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

/**
 * OpenFeign client gọi sang {@code cv-service} (Port 8082) để lấy tóm tắt CV của ứng viên.
 */
@FeignClient(
        name = "cv-service",
        url = "${app.services.cv-url}",
        configuration = FeignInternalTokenConfig.class
)
public interface CvFeignClient {

    @PostMapping("/internal/cvs/primary-ids")
    ApiResponse<Map<Long,Long>> primaryIds(@RequestBody List<Long> userIds);

    @GetMapping("/internal/cvs/{cvId}/owned-by/{userId}")
    ApiResponse<Boolean> belongsTo(@PathVariable("cvId") Long cvId, @PathVariable("userId") Long userId);

    @GetMapping("/internal/cvs/{cvId}/summary")
    ApiResponse<CvSummaryDTO> getCvSummary(@PathVariable("cvId") Long cvId);

    @GetMapping("/internal/cvs/{cvId}/application-snapshot/{candidateId}")
    ApiResponse<CvSnapshotDTO> getApplicationSnapshot(
            @PathVariable("cvId") Long cvId,
            @PathVariable("candidateId") Long candidateId,
            @RequestParam(value="expectedVersion",required=false) Integer expectedVersion);

    @GetMapping("/internal/cvs/{cvId}/ai-file")
    ResponseEntity<byte[]> downloadCvFile(@PathVariable("cvId") Long cvId);

    @GetMapping("/internal/cvs/{cvId}/application-pdf/{candidateId}")
    ResponseEntity<byte[]> downloadApplicationPdf(
            @PathVariable("cvId") Long cvId,
            @PathVariable("candidateId") Long candidateId);
}
