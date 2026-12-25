package com.example.authuser.config;

import com.timviecnhanh.storage.ImageProcessor;
import com.timviecnhanh.storage.ImageStore;
import com.timviecnhanh.storage.LocalImageStore;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.nio.file.Path;

@Configuration
public class ImageStorageConfiguration {
    @Bean
    ImageProcessor imageProcessor() {
        return new ImageProcessor();
    }

    @Bean
    ImageStore imageStore(@Value("${app.storage.images-path:/var/lib/tvn/assets}") String root) {
        return new LocalImageStore(Path.of(root));
    }
}
