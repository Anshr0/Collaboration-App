package com.example.Collaboration.App.entity;

import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "document_updates")
public class DocumentUpdate {

    @Id
    @GeneratedValue
    private Long id;

    private Long documentId;

    @Lob
    private byte[] crdtUpdate;

    @Column(name = "created_at")
    private LocalDateTime createdAt;


    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }



    public DocumentUpdate() {
    }

    public DocumentUpdate(Long id, Long documentId, byte[] crdtUpdate) {
        this.id = id;
        this.documentId = documentId;
        this.crdtUpdate = crdtUpdate;
    }

    public DocumentUpdate(Long documentId, byte[] crdtUpdate) {
        this.documentId = documentId;
        this.crdtUpdate = crdtUpdate;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getDocumentId() {
        return documentId;
    }

    public void setDocumentId(Long documentId) {
        this.documentId = documentId;
    }

    public byte[] getUpdate() {
        return crdtUpdate;
    }

    public void setUpdate(byte[] crdtUpdate) {
        this.crdtUpdate = crdtUpdate;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
