package com.example.Collaboration.App.dto;

public class DocumentEditMessage {
    private Long documentId;
    private String update;
    private String timestamp;

    public DocumentEditMessage() {
    }

    public DocumentEditMessage(Long documentId, String update, String timestamp) {
        this.documentId = documentId;
        this.update = update;
        this.timestamp = timestamp;
    }

    public Long getDocumentId() {
        return documentId;
    }

    public void setDocumentId(Long documentId) {
        this.documentId = documentId;
    }

    public String getUpdate() {
        return update;
    }

    public void setUpdate(String update) {
        this.update = update;
    }

    public String getTimestamp() {
        return timestamp;
    }

    public void setTimestamp(String timestamp) {
        this.timestamp = timestamp;
    }
}
