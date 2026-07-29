package com.example.Collaboration.App.repository;

import com.example.Collaboration.App.entity.DocumentUpdate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface DocumentUpdateRepository extends JpaRepository<DocumentUpdate, Long> {
    List<DocumentUpdate> findByDocumentIdOrderByCreatedAtAsc(Long documentId);
}
