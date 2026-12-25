package com.example.authuser.controller;

import com.example.authuser.service.AvatarService;
import com.timviecnhanh.storage.StoredImage;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class AvatarAssetController {
    private final AvatarService avatars;

    @GetMapping("/api/users/{userId}/avatar/{key}")
    public ResponseEntity<byte[]> get(@PathVariable Long userId, @PathVariable String key) {
        StoredImage image = avatars.get(userId, key);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(image.contentType()))
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .header("X-Content-Type-Options", "nosniff")
                .body(image.bytes());
    }
}
