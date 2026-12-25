package com.timviecnhanh.job.client.feign;

import com.timviecnhanh.job.client.dto.CandidateContactDTO;
import com.timviecnhanh.job.client.dto.DiscoverableCandidateDTO;
import com.timviecnhanh.job.client.dto.CandidateDiscoveryPageDTO;
import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.config.FeignInternalTokenConfig;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

import java.util.List;

/**
 * OpenFeign client gọi sang {@code auth-user-service} (Port 8081) cho tính năng Candidate Discovery
 * và mở khóa thông tin liên hệ sau khi ứng viên chấp nhận lời mời (UC-04).
 */
@FeignClient(
        name = "auth-user-service",
        url = "${app.services.auth-user-url}",
        configuration = FeignInternalTokenConfig.class
)
public interface AuthUserFeignClient {

    @GetMapping("/internal/candidates/discoverable")
    ApiResponse<List<DiscoverableCandidateDTO>> getDiscoverableCandidates(
            @RequestParam(value = "position", required = false) String position,
            @RequestParam(value = "location", required = false) String location,
            @RequestParam(value = "workType", required = false) String workType,
            @RequestParam(value = "skill", required = false) String skill,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "20") int size);

    @GetMapping("/internal/candidates/discoverable/page")
    ApiResponse<CandidateDiscoveryPageDTO> getDiscoverableCandidatePage(
            @RequestParam(value="keyword",required=false) String keyword,
            @RequestParam(value="position",required=false) String position,
            @RequestParam(value="location",required=false) String location,
            @RequestParam(value="workType",required=false) String workType,
            @RequestParam(value="education",required=false) String education,
            @RequestParam(value="openToWork",required=false) Boolean openToWork,
            @RequestParam(value="skillId",required=false) String skillId,
            @RequestParam(value="sort",defaultValue="updatedAt") String sort,
            @RequestParam(value="page",defaultValue="0") int page,
            @RequestParam(value="size",defaultValue="20") int size);

    @GetMapping("/internal/candidates/{userId}/contact")
    ApiResponse<CandidateContactDTO> getCandidateContact(@PathVariable("userId") Long userId);

    @PostMapping("/internal/candidates/names")
    ApiResponse<java.util.Map<Long,String>> getCandidateNames(@RequestBody List<Long> userIds);
}
