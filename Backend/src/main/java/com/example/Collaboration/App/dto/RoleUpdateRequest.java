package com.example.Collaboration.App.dto;

import com.example.Collaboration.App.entity.Role;

public class RoleUpdateRequest {
    private Role role;

    public RoleUpdateRequest() {
    }

    public RoleUpdateRequest(Role role) {
        this.role = role;
    }

    public Role getRole() {
        return role;
    }

    public void setRole(Role role) {
        this.role = role;
    }
}
