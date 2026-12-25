package com.example.authuser.exception;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Chuẩn hóa JSON lỗi. Mặc định Spring Boot ẩn thông báo lỗi của ResponseStatusException,
 * lớp này đưa "message" trở lại để frontend/Postman đọc được.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> handleStatus(ResponseStatusException ex) {
        int code = ex.getStatusCode().value();
        HttpStatus st = HttpStatus.resolve(code);
        return ResponseEntity.status(ex.getStatusCode())
                .body(body(code, st != null ? st.getReasonPhrase() : "Error", ex.getReason(), null));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        Map<String, String> fields = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors().forEach(f -> fields.putIfAbsent(f.getField(), f.getDefaultMessage()));
        return ResponseEntity.badRequest().body(body(400, "Bad Request", "Dữ liệu không hợp lệ", fields));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> handleUnreadable(HttpMessageNotReadableException ex) {
        return ResponseEntity.badRequest()
                .body(body(400, "Bad Request", "Nội dung JSON không hợp lệ hoặc giá trị không đúng định dạng", null));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, Object>> handleUploadTooLarge(MaxUploadSizeExceededException ex) {
        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE)
                .body(body(413, "Payload Too Large", "Ảnh không được vượt quá 2 MB", null));
    }

    private Map<String, Object> body(int status, String error, String message, Map<String, String> fieldErrors) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("timestamp", LocalDateTime.now().toString());
        m.put("status", status);
        m.put("error", error);
        m.put("message", message);
        if (fieldErrors != null) {
            m.put("fieldErrors", fieldErrors);
        }
        return m;
    }
}
