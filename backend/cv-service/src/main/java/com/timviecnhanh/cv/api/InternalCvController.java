package com.timviecnhanh.cv.api;

import com.timviecnhanh.cv.api.Contracts.*;
import com.timviecnhanh.cv.service.CvService;
import lombok.RequiredArgsConstructor;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController @RequestMapping("/internal/cvs") @RequiredArgsConstructor
public class InternalCvController {
    private final CvService service;
    @PostMapping("/primary-ids")
    public ApiResponse<Map<Long,Long>> primaryIds(@RequestBody List<Long> userIds) {
        return ApiResponse.ok(service.primaryCvIds(userIds));
    }
    @GetMapping("/candidates/{candidateId}/primary") public ApiResponse<Summary> primary(@PathVariable Long candidateId) { return ApiResponse.ok(service.primarySummary(candidateId)); }
    @GetMapping("/{id}/owned-by/{userId}")
    public ApiResponse<Boolean> belongsTo(@PathVariable Long id, @PathVariable Long userId) {
        return ApiResponse.ok(service.belongsTo(id, userId));
    }
    @GetMapping("/{id}/summary") public ApiResponse<Summary> summary(@PathVariable Long id) { return ApiResponse.ok(service.summary(id)); }
    @GetMapping("/{id}/ai-data") public ApiResponse<CvView> ai(@PathVariable Long id) { return ApiResponse.ok(service.aiData(id)); }
    @GetMapping("/{id}/ai-file") public ResponseEntity<byte[]> file(@PathVariable Long id) { return CvController.download(id,service.aiFile(id)); }
    @GetMapping("/{id}/application-snapshot/{candidateId}")
    public ApiResponse<ApplicationSnapshotView> applicationSnapshot(
            @PathVariable Long id, @PathVariable Long candidateId,
            @RequestParam(required=false) Integer expectedVersion) {
        return ApiResponse.ok(service.applicationSnapshot(candidateId, id, expectedVersion));
    }
    @GetMapping("/{id}/application-pdf/{candidateId}")
    public ResponseEntity<byte[]> applicationPdf(
            @PathVariable Long id, @PathVariable Long candidateId) {
        return CvController.download(id,service.applicationPdf(candidateId,id));
    }
}
