package com.jobportal.config;

import com.jobportal.entity.Role;
import com.jobportal.entity.User;
import com.jobportal.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class DataInitializer {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    @Bean
    CommandLineRunner createAdmin(UserRepository users, PasswordEncoder encoder,
                                  @Value("${admin.email}") String email,
                                  @Value("${admin.password}") String password) {
        return args -> {
            if (!users.existsByEmail(email)) {
                users.save(User.builder()
                        .name("Admin")
                        .email(email)
                        .password(encoder.encode(password))
                        .role(Role.ADMIN)
                        .approved(true)
                        .build());
                log.info("Default admin created: {}", email);
            }
        };
    }
}
