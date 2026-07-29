package com.example.Collaboration.App.entity;

import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "chat_messages")
public class ChatMessage {

    @Id
    @GeneratedValue
    private Long id;

    @ManyToOne
    @JoinColumn(name = "workspace_id")
    private Workspace workspace;

    @ManyToOne
    @JoinColumn(name = "sender_id")
    private WorkspaceMember sender;

    private String content;

    @Column(name = "sent_at")
    private LocalDateTime sentAt;


    @PrePersist
    protected void onCreate() {
        this.sentAt = LocalDateTime.now();
    }



    public ChatMessage() {
    }

    public ChatMessage(Long id, Workspace workspace, WorkspaceMember sender, String content) {
        this.id = id;
        this.workspace = workspace;
        this.sender = sender;
        this.content = content;
    }

    public ChatMessage(Workspace workspace, WorkspaceMember sender, String content) {
        this.workspace = workspace;
        this.sender = sender;
        this.content = content;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Workspace getWorkspace() {
        return workspace;
    }

    public void setWorkspace(Workspace workspace) {
        this.workspace = workspace;
    }

    public WorkspaceMember getSender() {
        return sender;
    }

    public void setSender(WorkspaceMember sender) {
        this.sender = sender;
    }

    public String getContent() {
        return content;
    }

    public void setContent(String content) {
        this.content = content;
    }

    public LocalDateTime getSentAt() {
        return sentAt;
    }

    public void setSentAt(LocalDateTime sentAt) {
        this.sentAt = sentAt;
    }
}
