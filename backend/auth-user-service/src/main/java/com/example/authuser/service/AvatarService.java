package com.example.authuser.service;

import com.example.authuser.dto.UserResponse;
import com.example.authuser.entity.User;
import com.example.authuser.repository.UserRepository;
import com.timviecnhanh.storage.ImageProcessingException;
import com.timviecnhanh.storage.ImageProcessor;
import com.timviecnhanh.storage.ImageStore;
import com.timviecnhanh.storage.StoredImage;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AvatarService {
    private final UserRepository users;
    private final ImageProcessor processor;
    private final ImageStore store;

    @Transactional
    public UserResponse upload(Long userId, MultipartFile file) {
        User user = users.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));
        StoredImage image = process(file);
        String key = put(userId, image);
        user.setAvatarUrl("/api/users/" + userId + "/avatar/" + key);
        return UserResponse.from(user);
    }

    @Transactional
    public UserResponse delete(Long userId) {
        User user = users.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));
        user.setAvatarUrl(null);
        return UserResponse.from(user);
    }

    public StoredImage get(Long userId, String key) {
        if (userId == null || userId <= 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh");
        }
        User user = users.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh"));
        String activeUrl = "/api/users/" + userId + "/avatar/" + key;
        if (!activeUrl.equals(user.getAvatarUrl())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh");
        }
        try {
            return store.get("avatars", userId, key)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh"));
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể đọc ảnh");
        }
    }

    private StoredImage process(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cần chọn ảnh");
        }
        if (file.getSize() > ImageProcessor.MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Ảnh không được vượt quá 2 MB");
        }
        try {
            return processor.process(file.getBytes());
        } catch (ImageProcessingException e) {
            HttpStatus status = e.isTooLarge() ? HttpStatus.PAYLOAD_TOO_LARGE : HttpStatus.BAD_REQUEST;
            throw new ResponseStatusException(status, "Ảnh phải là JPEG hoặc PNG hợp lệ và không vượt giới hạn");
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể đọc ảnh tải lên");
        }
    }

    private String put(Long userId, StoredImage image) {
        try {
            return store.put("avatars", userId, image);
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể lưu ảnh");
        }
    }
}
