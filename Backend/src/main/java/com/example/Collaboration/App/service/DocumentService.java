package com.example.Collaboration.App.service;

import com.example.Collaboration.App.entity.Document;
import com.example.Collaboration.App.entity.Workspace;
import com.example.Collaboration.App.repository.DocumentRepository;
import com.example.Collaboration.App.repository.WorkspaceRepository;
import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class DocumentService {

    private final DocumentRepository documentRepository;
    private final WorkspaceRepository workspaceRepository;

    public DocumentService(DocumentRepository documentRepository, WorkspaceRepository workspaceRepository) {
        this.documentRepository = documentRepository;
        this.workspaceRepository = workspaceRepository;
    }

    public List<Document> getAllDocumentsInWorkspace(Long workspaceId) {
        return documentRepository.findDocumentsByWorkspaceIdOrderByUpdatedAtDesc(workspaceId);
    }

    public List<Document> getDocumentsInWorkspaceByName(Long workspaceId, String name) {
        return documentRepository.findDocumentsByWorkspaceIdOrderByUpdatedAtDesc(workspaceId).stream().filter(document -> document.getName().toLowerCase().contains(name.toLowerCase())).collect(Collectors.toList());
    }

    public Optional<Document> getDocumentInWorkspace(Long workspaceId, Long documentId) {
        if (workspaceId != null) {
        return documentRepository.findDocumentByWorkspaceIdAndId(workspaceId, documentId);
        } else {
            return documentRepository.findById(documentId);
        }
    }

    public Document createDocumentInWorkspace(Long workspaceId, Document document) {
        Workspace workspace = workspaceRepository.findById(workspaceId)
                .orElseThrow(() -> new RuntimeException("Workspace not found"));
        document.setWorkspace(workspace);
        return documentRepository.save(document);
    }

    public Document updateDocumentName(Long workspaceId, Long documentId, Document updatedDocument) {
        Optional<Document> foundDocument = documentRepository.findDocumentByWorkspaceIdAndId(workspaceId, documentId);
        if (foundDocument.isPresent()) {
            Document documentToUpdate = foundDocument.get();
            documentToUpdate.setName(updatedDocument.getName());
            return documentRepository.save(documentToUpdate);
        }
        return null;
    }

    @Transactional
    public boolean deleteDocument(Long workspaceId, Long documentId) {
        Optional<Document> foundDocument = documentRepository.findDocumentByWorkspaceIdAndId(workspaceId, documentId);
        if (foundDocument.isPresent()) {
            documentRepository.deleteDocumentByWorkspaceIdAndId(workspaceId, documentId);
            return true;
        }
        return false;
    }
}
