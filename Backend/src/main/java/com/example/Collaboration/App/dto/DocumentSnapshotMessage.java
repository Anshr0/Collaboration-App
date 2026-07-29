package com.example.Collaboration.App.dto;

public class DocumentSnapshotMessage {

    private Long documentId;
    private String snapshot;
    private String timestamp;

    public DocumentSnapshotMessage() {
    }

    public DocumentSnapshotMessage(Long documentId, String snapshot) {
        this.documentId = documentId;
        this.snapshot = snapshot;
    }

    public DocumentSnapshotMessage(Long documentId, String snapshot, String timestamp) {
        this.documentId = documentId;
        this.snapshot = snapshot;
        this.timestamp = timestamp;
    }

    public Long getDocumentId() {
        return documentId;
    }

    public void setDocumentId(Long documentId) {
        this.documentId = documentId;
    }

    public String getSnapshot() {
        return snapshot;
    }

    public void setSnapshot(String snapshot) {
        this.snapshot = snapshot;
    }

    public String getTimestamp() {
        return timestamp;
    }

    public void setTimestamp(String timestamp) {
        this.timestamp = timestamp;
    }
}
