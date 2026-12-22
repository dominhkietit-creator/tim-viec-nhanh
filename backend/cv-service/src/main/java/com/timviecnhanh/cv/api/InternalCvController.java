package com.timviecnhanh.cv.api;

import com.timviecnhanh.cv.api.Contracts.*;
import com.timviecnhanh.cv.service.CvService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController @RequestMapping("/internal/cvs") @RequiredArgsConstructor
public class InternalCvController {
    private final CvService service;
    @GetMapping("/candidates/{candidateId}/primary") public ApiResponse<Summary> primary(@PathVariable Long candidateId) { return ApiResponse.ok(service.primarySummary(candidateId)); }
    @GetMapping("/{id}/summary") public ApiResponse<Summary> summary(@PathVariable Long id) { return ApiResponse.ok(service.summary(id)); }
    @GetMapping("/{id}/ai-data") public ApiResponse<CvView> ai(@PathVariable Long id) { return ApiResponse.ok(service.aiData(id)); }
    @GetMapping("/{id}/ai-file") public ResponseEntity<byte[]> file(@PathVariable Long id) { return CvController.download(id,service.aiFile(id)); }
}
