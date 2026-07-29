package com.example.Collaboration.App.dto;

public class InviteUserRequest {
    private String usernameOrEmail;

    public InviteUserRequest() {
    }

    public InviteUserRequest(String usernameOrEmail) {
        this.usernameOrEmail = usernameOrEmail;
    }

    public String getUsernameOrEmail() {
        return usernameOrEmail;
    }

    public void setUsernameOrEmail(String usernameOrEmail) {
        this.usernameOrEmail = usernameOrEmail;
    }
}
