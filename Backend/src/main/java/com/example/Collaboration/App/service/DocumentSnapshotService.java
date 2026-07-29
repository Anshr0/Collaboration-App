package com.example.Collaboration.App.service;

import com.example.Collaboration.App.entity.DocumentSnapshot;
import com.example.Collaboration.App.repository.DocumentSnapshotRepository;
import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;

@Service
public class DocumentSnapshotService {

    private final DocumentSnapshotRepository documentSnapshotRepository;

    public DocumentSnapshotService(DocumentSnapshotRepository documentSnapshotRepository) {
        this.documentSnapshotRepository = documentSnapshotRepository;
    }

    @Transactional
    public DocumentSnapshot saveOrUpdateSnapshot(Long documentId, byte[] snapshot) {
        System.out.println("Saving snapshot for document...");
        
        DocumentSnapshot foundDocumentSnapshot = documentSnapshotRepository.findById(documentId).orElse(null);
        if (foundDocumentSnapshot == null) {
            System.out.println("Creating new snapshot...");
            DocumentSnapshot newDocumentSnapshot = new DocumentSnapshot(documentId, snapshot);
            DocumentSnapshot savedSnapshot = documentSnapshotRepository.save(newDocumentSnapshot);
            System.out.println("New snapshot saved");
            return savedSnapshot;
        }
        System.out.println("Updating existing snapshot...");
        foundDocumentSnapshot.setSnapshot(snapshot);
        DocumentSnapshot saved = documentSnapshotRepository.save(foundDocumentSnapshot);
        System.out.println("Updated snapshot saved");
        return saved;
    }

    public DocumentSnapshot loadSnapshot(Long documentId) {
        System.out.println("Loading snapshot...");
        DocumentSnapshot snapshot = documentSnapshotRepository.findById(documentId).orElse(null);
        if (snapshot == null) {
            throw new RuntimeException("Snapshot not found");
        }
        return snapshot;
    }
}