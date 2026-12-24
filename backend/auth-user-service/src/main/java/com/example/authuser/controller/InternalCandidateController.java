package com.example.authuser.controller;

import com.example.authuser.dto.AnonymousCandidateDTO;
import com.example.authuser.dto.CandidateAiContextResponse;
import com.example.authuser.dto.ApiResponse;
import com.example.authuser.dto.ConsentResponse;
import com.example.authuser.dto.CandidateContactDTO;
import com.example.authuser.dto.CandidateRefDTO;
import com.example.authuser.dto.CandidateDiscoveryPageDTO;
import com.example.authuser.service.CandidateService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/** Chỉ service khác gọi (Feign). API Gateway KHÔNG route /internal/**. */
@RestController
@RequestMapping("/internal/candidates")
@RequiredArgsConstructor
public class InternalCandidateController {

    private final CandidateService candidateService;

    @GetMapping("/{userId}/consents")
    public ApiResponse<ConsentResponse> consents(@PathVariable Long userId) {
        return ApiResponse.ok(candidateService.getConsents(userId));
    }

    @GetMapping("/{userId}/ai-context")
    public ApiResponse<CandidateAiContextResponse> aiContext(@PathVariable Long userId) {
        return ApiResponse.ok(candidateService.aiContext(userId));
    }

    @GetMapping("/discoverable")
    public ApiResponse<List<AnonymousCandidateDTO>> discoverable(
            @RequestParam(required = false) String position,
            @RequestParam(required = false) String location,
            @RequestParam(required = false) String workType,
            @RequestParam(required = false) String skill,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(candidateService.discoverable(position, location, workType, skill, page, size));
    }

    @GetMapping("/discoverable/page")
    public ApiResponse<CandidateDiscoveryPageDTO> discoverablePage(
            @RequestParam(required=false) String keyword,
            @RequestParam(required=false) String position,
            @RequestParam(required=false) String location,
            @RequestParam(required=false) String workType,
            @RequestParam(required=false) String education,
            @RequestParam(required=false) Boolean openToWork,
            @RequestParam(required=false) String skillId,
            @RequestParam(defaultValue="updatedAt") String sort,
            @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) {
        return ApiResponse.ok(candidateService.discoverablePage(
                keyword,position,location,workType,education,openToWork,skillId,sort,page,size));
    }

    /** Resolve the candidate ID used by job-recruitment-service from an internal user ID. */
    @GetMapping("/by-user/{userId}")
    public CandidateRefDTO byUser(@PathVariable Long userId) {
        return candidateService.findByUser(userId);
    }

    @GetMapping("/{id}/contact")
    public ApiResponse<CandidateContactDTO> contact(@PathVariable Long id) {
        return ApiResponse.ok(candidateService.contact(id));
    }

    @PostMapping("/names")
    public ApiResponse<Map<Long,String>> names(@RequestBody List<Long> userIds) {
        return ApiResponse.ok(candidateService.names(userIds));
    }
}
