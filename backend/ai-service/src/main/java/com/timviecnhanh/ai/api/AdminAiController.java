package com.timviecnhanh.ai.api;
import com.timviecnhanh.ai.api.Contracts.*;
import com.timviecnhanh.ai.service.AiService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController @RequestMapping("/api/admin/ai") @RequiredArgsConstructor
public class AdminAiController {
    private final AiService service;
    @GetMapping("/usage") public ApiResponse<PageView<UsageView>> usage(@RequestParam(defaultValue="30") int days,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size) { return ApiResponse.ok(service.adminUsage(days,page,size)); }
    @GetMapping("/usage/stats") public ApiResponse<UsageTotals> stats(@RequestParam(defaultValue="30") int days) { return ApiResponse.ok(service.totals(days)); }
}
