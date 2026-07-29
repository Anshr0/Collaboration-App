package com.example.Collaboration.App.repository;

import com.example.Collaboration.App.entity.Document;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DocumentRepository extends JpaRepository<Document, Long> {

    List<Document> findDocumentsByWorkspaceIdOrderByUpdatedAtDesc(Long workspaceId);

    Optional<Document> findDocumentByWorkspaceIdAndId(Long workspaceId, Long documentId);

    void deleteDocumentByWorkspaceIdAndId(Long workspaceId, Long documentId);
    
    List<Document> findByWorkspaceId(Long workspaceId);
}