package com.example.Collaboration.App.controller;

import com.example.Collaboration.App.entity.Document;
import com.example.Collaboration.App.entity.Role;
import com.example.Collaboration.App.entity.User;
import com.example.Collaboration.App.service.AuthenticationService;
import com.example.Collaboration.App.service.DocumentService;
import com.example.Collaboration.App.service.WorkspaceService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/v1/workspaces")
public class DocumentController {

    private final DocumentService documentService;
    private final WorkspaceService workspaceService;
    private final AuthenticationService authenticationService;

    public DocumentController(DocumentService documentService, WorkspaceService workspaceService, AuthenticationService authenticationService) {
        this.documentService = documentService;
        this.workspaceService = workspaceService;
        this.authenticationService = authenticationService;
    }

    private User getCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        UserDetails userDetails = (UserDetails) authentication.getPrincipal();
        String username = userDetails.getUsername();
        return authenticationService.getCurrentUserByUsername(username);
    }

    @GetMapping("/{workspaceId}/documents")
    public List<Document> getDocumentsInWorkspace(@PathVariable Long workspaceId, @RequestParam(required = false) String name) {
        if (name != null) {
            return documentService.getDocumentsInWorkspaceByName(workspaceId, name);
        }
        return documentService.getAllDocumentsInWorkspace(workspaceId);
    }

    @GetMapping("/{workspaceId}/documents/{documentId}")
    public ResponseEntity<Document> getDocumentInWorkspace(@PathVariable Long workspaceId, @PathVariable Long documentId) {
        Optional<Document> foundDocument = documentService.getDocumentInWorkspace(workspaceId, documentId);
        return foundDocument.map(ResponseEntity::ok).orElse(new ResponseEntity<>(HttpStatus.NOT_FOUND));
    }

    @PostMapping("/{workspaceId}/documents")
    public ResponseEntity<?> createDocumentInWorkspace(@PathVariable Long workspaceId, @RequestBody Document document) {
        try {
            User currentUser = getCurrentUser();

            Role userRole = workspaceService.getUserRoleInWorkspace(workspaceId, currentUser.getId());
            if (userRole == Role.VIEWER) {
                return new ResponseEntity<>("Only editors and owners can create documents", HttpStatus.FORBIDDEN);
            }
            
            document.setCreatedBy(currentUser);
        Document newDocument = documentService.createDocumentInWorkspace(workspaceId, document);
        return new ResponseEntity<>(newDocument, HttpStatus.CREATED);
        } catch (Exception e) {
            return new ResponseEntity<>(e.getMessage(), HttpStatus.BAD_REQUEST);
        }
    }

    @PutMapping("/{workspaceId}/documents/{documentId}")
    public ResponseEntity<?> updateDocumentName(@PathVariable Long workspaceId, @PathVariable Long documentId, @RequestBody Document document) {
        try {
            User currentUser = getCurrentUser();

            Role userRole = workspaceService.getUserRoleInWorkspace(workspaceId, currentUser.getId());
            if (userRole == Role.VIEWER) {
                return new ResponseEntity<>("Only editors and owners can update documents", HttpStatus.FORBIDDEN);
            }
            
        Document updatedDocument = documentService.updateDocumentName(workspaceId, documentId, document);
        if (updatedDocument != null) {
            return ResponseEntity.ok(updatedDocument);
        }
        return new ResponseEntity<>("Document not found", HttpStatus.NOT_FOUND);
        } catch (Exception e) {
            return new ResponseEntity<>(e.getMessage(), HttpStatus.BAD_REQUEST);
        }
    }

    @DeleteMapping("/{workspaceId}/documents/{documentId}")
    public ResponseEntity<?> deleteDocument(@PathVariable Long workspaceId, @PathVariable Long documentId) {
        try {
            User currentUser = getCurrentUser();

            if (!workspaceService.isWorkspaceOwner(workspaceId, currentUser.getId())) {
                return new ResponseEntity<>("Only workspace owners can delete documents", HttpStatus.FORBIDDEN);
            }

            if (documentService.deleteDocument(workspaceId, documentId)) {
                return new ResponseEntity<>(HttpStatus.NO_CONTENT);
            }

            return new ResponseEntity<>("Document not found", HttpStatus.NOT_FOUND);
        } catch (Exception e) {
            return new ResponseEntity<>(e.getMessage(), HttpStatus.BAD_REQUEST);
        }
    }
}
