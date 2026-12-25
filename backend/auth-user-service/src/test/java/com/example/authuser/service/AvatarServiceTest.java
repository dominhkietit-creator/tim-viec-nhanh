package com.example.authuser.service;

import com.example.authuser.controller.AvatarAssetController;
import com.example.authuser.entity.User;
import com.example.authuser.repository.UserRepository;
import com.timviecnhanh.storage.ImageProcessor;
import com.timviecnhanh.storage.ImageStore;
import com.timviecnhanh.storage.StoredImage;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AvatarServiceTest {
    @Mock UserRepository users;
    @Mock ImageProcessor processor;
    @Mock ImageStore store;
    @InjectMocks AvatarService service;

    @Test
    void uploadAndDeleteUpdateOnlyTheAccountAvatarReference() throws Exception {
        User user = new User();
        user.setId(42L);
        user.setFullName("Test candidate");
        user.setEmail("candidate-test@example.test");
        StoredImage image = new StoredImage(new byte[]{1, 2, 3}, "jpg", "image/jpeg", 10, 10, "a".repeat(64));
        when(users.findById(42L)).thenReturn(Optional.of(user));
        when(processor.process(any())).thenReturn(image);
        when(store.put("avatars", 42L, image)).thenReturn(image.sha256() + ".jpg");

        var uploaded = service.upload(42L,
                new MockMultipartFile("file", "portrait.jpg", "image/jpeg", new byte[]{9}));
        assertThat(uploaded.avatarUrl()).isEqualTo("/api/users/42/avatar/" + image.sha256() + ".jpg");

        var deleted = service.delete(42L);
        assertThat(deleted.avatarUrl()).isNull();
        verify(store, never()).put(eq("cv-portraits"), anyLong(), any());
    }

    @Test
    void rejectsUploadForUnknownAccountBeforeReadingTheFile() {
        when(users.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.upload(99L,
                new MockMultipartFile("file", "portrait.jpg", "image/jpeg", new byte[]{1})))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(processor, store);
    }

    @Test
    void replaceAndDeleteRevokeOldAvatarUrlsAndPreventCaching() throws Exception {
        User user = new User();
        user.setId(42L);
        user.setFullName("Synthetic candidate");
        user.setEmail("candidate@example.test");
        StoredImage first = new StoredImage(new byte[]{1}, "jpg", "image/jpeg", 10, 10, "a".repeat(64));
        StoredImage replacement = new StoredImage(new byte[]{2}, "png", "image/png", 10, 10, "b".repeat(64));
        String firstKey = first.sha256() + ".jpg";
        String replacementKey = replacement.sha256() + ".png";
        when(users.findById(42L)).thenReturn(Optional.of(user));
        when(processor.process(any())).thenReturn(first, replacement);
        when(store.put("avatars", 42L, first)).thenReturn(firstKey);
        when(store.put("avatars", 42L, replacement)).thenReturn(replacementKey);
        when(store.get("avatars", 42L, firstKey)).thenReturn(Optional.of(first));
        when(store.get("avatars", 42L, replacementKey)).thenReturn(Optional.of(replacement));

        service.upload(42L, new MockMultipartFile("file", "first.jpg", "image/jpeg", new byte[]{1}));
        assertThat(service.get(42L, firstKey)).isEqualTo(first);

        var replaced = service.upload(42L,
                new MockMultipartFile("file", "replacement.png", "image/png", new byte[]{2}));
        assertThat(replaced.avatarUrl()).isEqualTo("/api/users/42/avatar/" + replacementKey);
        assertThatThrownBy(() -> service.get(42L, firstKey))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode().value()).isEqualTo(404));

        var response = new AvatarAssetController(service).get(42L, replacementKey);
        assertThat(response.getHeaders().getCacheControl()).isEqualTo("no-store");

        assertThat(service.delete(42L).avatarUrl()).isNull();
        assertThatThrownBy(() -> service.get(42L, replacementKey))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode().value()).isEqualTo(404));
        verify(store, times(1)).get("avatars", 42L, firstKey);
        verify(store, times(1)).get("avatars", 42L, replacementKey);
    }

    @Test
    void sameImageForTwoAccountsRemainsAvailableToTheAccountThatKeepsIt() throws Exception {
        User firstUser = new User();
        firstUser.setId(42L);
        User secondUser = new User();
        secondUser.setId(43L);
        StoredImage sharedContent = new StoredImage(
                new byte[]{1, 2, 3}, "jpg", "image/jpeg", 10, 10, "c".repeat(64));
        String key = sharedContent.sha256() + ".jpg";
        when(users.findById(42L)).thenReturn(Optional.of(firstUser));
        when(users.findById(43L)).thenReturn(Optional.of(secondUser));
        when(processor.process(any())).thenReturn(sharedContent);
        when(store.put("avatars", 42L, sharedContent)).thenReturn(key);
        when(store.put("avatars", 43L, sharedContent)).thenReturn(key);
        when(store.get("avatars", 43L, key)).thenReturn(Optional.of(sharedContent));

        service.upload(42L, new MockMultipartFile("file", "same.jpg", "image/jpeg", new byte[]{1}));
        service.upload(43L, new MockMultipartFile("file", "same.jpg", "image/jpeg", new byte[]{1}));
        assertThat(firstUser.getAvatarUrl()).endsWith(key);
        assertThat(secondUser.getAvatarUrl()).endsWith(key);
        assertThat(firstUser.getAvatarUrl()).isNotEqualTo(secondUser.getAvatarUrl());

        service.delete(42L);
        assertThatThrownBy(() -> service.get(42L, key))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode().value()).isEqualTo(404));
        assertThat(service.get(43L, key)).isEqualTo(sharedContent);
        verify(store, never()).get("avatars", 42L, key);
        verify(store, times(1)).get("avatars", 43L, key);
    }
}
