package com.timviecnhanh.cv.api;

import com.timviecnhanh.cv.api.Contracts.*;
import com.timviecnhanh.cv.service.TemplateService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController @RequiredArgsConstructor
public class TemplateController {
    private final TemplateService service;
    @GetMapping("/api/cv-templates") public ApiResponse<List<TemplateView>> list() { return ApiResponse.ok(service.list(false)); }
    @GetMapping("/api/admin/cv-templates") public ApiResponse<List<TemplateView>> adminList() { return ApiResponse.ok(service.list(true)); }
    @PostMapping("/api/admin/cv-templates") @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<TemplateView> create(@Valid @RequestBody TemplateInput input) { return ApiResponse.ok(service.save(null,input)); }
    @PutMapping("/api/admin/cv-templates/{id}") public ApiResponse<TemplateView> update(@PathVariable Long id,@Valid @RequestBody TemplateInput input) { return ApiResponse.ok(service.save(id,input)); }
}
