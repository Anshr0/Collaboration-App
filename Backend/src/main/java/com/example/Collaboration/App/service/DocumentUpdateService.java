package com.example.Collaboration.App.service;

import com.example.Collaboration.App.entity.Document;
import com.example.Collaboration.App.entity.DocumentUpdate;
import com.example.Collaboration.App.repository.DocumentRepository;
import com.example.Collaboration.App.repository.DocumentUpdateRepository;
import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class DocumentUpdateService {

    private final DocumentUpdateRepository documentUpdateRepository;
    private final DocumentRepository documentRepository;

    public DocumentUpdateService(DocumentUpdateRepository documentUpdateRepository, DocumentRepository documentRepository) {
        this.documentUpdateRepository = documentUpdateRepository;
        this.documentRepository = documentRepository;
    }

    public DocumentUpdate saveUpdate(Long documentId, byte[] updateBytes) {
        DocumentUpdate documentUpdate = new DocumentUpdate(documentId, updateBytes);
        Document document = documentRepository.findById(documentId)
                .orElseThrow(() -> new RuntimeException("Document not found"));

        document.setUpdatedAt(LocalDateTime.now());
        documentRepository.save(document);
        return documentUpdateRepository.save(documentUpdate);
    }

    public List<DocumentUpdate> getUpdatesForDocument(Long documentId) {
        if (documentRepository.findById(documentId).isEmpty()) {
            throw new RuntimeException("Document not found");
        }
        return documentUpdateRepository.findByDocumentIdOrderByCreatedAtAsc(documentId);
    }

    @Transactional
    public void deleteUpdatesForDocument(Long documentId) {
        if (documentRepository.findById(documentId).isEmpty()) {
            throw new RuntimeException("Document not found");
        }
        List<DocumentUpdate> documentUpdates = documentUpdateRepository.findByDocumentIdOrderByCreatedAtAsc(documentId);
        documentUpdateRepository.deleteAll(documentUpdates);
    }
}
