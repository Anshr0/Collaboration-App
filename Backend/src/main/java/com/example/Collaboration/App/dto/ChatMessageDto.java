package com.example.Collaboration.App.dto;

import java.time.LocalDateTime;

public class ChatMessageDto {
    private Long id;
    private Long workspaceId;
    private Long senderId;
    private String content;
    private String senderUsername;
    private String senderFirstName;
    private String senderLastName;
    private LocalDateTime sentAt;

    public ChatMessageDto() {
    }

    public ChatMessageDto(Long id, Long workspaceId, Long senderId, String content, String senderUsername, String senderFirstName, String senderLastName, LocalDateTime sentAt) {
        this.id = id;
        this.workspaceId = workspaceId;
        this.senderId = senderId;
        this.content = content;
        this.senderUsername = senderUsername;
        this.senderFirstName = senderFirstName;
        this.senderLastName = senderLastName;
        this.sentAt = sentAt;
    }

    // Getters
    public Long getId() {
        return id;
    }

    public Long getWorkspaceId() {
        return workspaceId;
    }

    public Long getSenderId() {
        return senderId;
    }

    public String getContent() {
        return content;
    }

    public String getSenderUsername() {
        return senderUsername;
    }

    public String getSenderFirstName() {
        return senderFirstName;
    }

    public String getSenderLastName() {
        return senderLastName;
    }

    public LocalDateTime getSentAt() {
        return sentAt;
    }

    // Setters (required for ModelMapper)
    public void setId(Long id) {
        this.id = id;
    }

    public void setWorkspaceId(Long workspaceId) {
        this.workspaceId = workspaceId;
    }

    public void setSenderId(Long senderId) {
        this.senderId = senderId;
    }

    public void setContent(String content) {
        this.content = content;
    }

    public void setSenderUsername(String senderUsername) {
        this.senderUsername = senderUsername;
    }

    public void setSenderFirstName(String senderFirstName) {
        this.senderFirstName = senderFirstName;
    }

    public void setSenderLastName(String senderLastName) {
        this.senderLastName = senderLastName;
    }

    public void setSentAt(LocalDateTime sentAt) {
        this.sentAt = sentAt;
    }
}