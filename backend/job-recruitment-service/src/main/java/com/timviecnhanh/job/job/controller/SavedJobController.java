package com.timviecnhanh.job.job.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.security.SecurityUtils;
import com.timviecnhanh.job.job.service.SavedJobService;
import com.timviecnhanh.job.job.service.SavedJobService.SavedJob;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/saved-jobs")
@PreAuthorize("hasAnyRole('CANDIDATE', 'RECRUITER', 'ADMIN')")
@RequiredArgsConstructor
public class SavedJobController {
    private final SavedJobService service;

    @GetMapping
    public ApiResponse<PageResponse<SavedJob>> list(@RequestParam(defaultValue = "0") int page,
                                                   @RequestParam(defaultValue = "20") int size,
                                                   @RequestParam(required = false) String keyword,
                                                   @RequestParam(defaultValue = "newest") String sort) {
        return ApiResponse.ok(service.list(userId(), page, size, keyword, sort));
    }

    @GetMapping("/{jobId}")
    public ApiResponse<Boolean> isSaved(@PathVariable long jobId) {
        return ApiResponse.ok(service.isSaved(userId(), jobId));
    }

    @PutMapping("/{jobId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void save(@PathVariable long jobId) {
        service.save(userId(), jobId);
    }

    @DeleteMapping("/{jobId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@PathVariable long jobId) {
        service.remove(userId(), jobId);
    }

    private long userId() {
        return SecurityUtils.requireCurrentUser().userId();
    }
}
