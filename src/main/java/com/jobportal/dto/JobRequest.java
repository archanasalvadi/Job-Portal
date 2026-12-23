package com.jobportal.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PositiveOrZero;

public record JobRequest(
        @NotBlank String title,
        @NotBlank String description,
        @NotBlank String company,
        @NotBlank String location,
        @PositiveOrZero Double salary,
        String skills) {
}
