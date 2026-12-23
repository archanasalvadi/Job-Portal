package com.jobportal.dto;

public record AuthResponse(String token, String role, String name, boolean approved) {
}
