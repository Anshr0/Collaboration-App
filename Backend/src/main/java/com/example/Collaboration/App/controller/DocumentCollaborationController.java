package com.example.Collaboration.App.controller;

import com.example.Collaboration.App.dto.DocumentEditMessage;
import com.example.Collaboration.App.dto.DocumentSnapshotMessage;
import com.example.Collaboration.App.dto.DocumentStateResponse;
import com.example.Collaboration.App.entity.Document;
import com.example.Collaboration.App.entity.DocumentSnapshot;
import com.example.Collaboration.App.entity.DocumentUpdate;
import com.example.Collaboration.App.entity.Role;
import com.example.Collaboration.App.entity.User;
import com.example.Collaboration.App.service.AuthenticationService;
import com.example.Collaboration.App.service.DocumentService;
import com.example.Collaboration.App.service.DocumentSnapshotService;
import com.example.Collaboration.App.service.DocumentUpdateService;
import com.example.Collaboration.App.service.WorkspaceService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Base64;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class DocumentCollaborationController {
    private final DocumentUpdateService documentUpdateService;
    private final DocumentSnapshotService documentSnapshotService;
    private final DocumentService documentService;
    private final WorkspaceService workspaceService;
    private final AuthenticationService authenticationService;

    public DocumentCollaborationController(DocumentUpdateService documentUpdateService, 
                                         DocumentSnapshotService documentSnapshotService,
                                         DocumentService documentService,
                                         WorkspaceService workspaceService,
                                         AuthenticationService authenticationService) {
        this.documentUpdateService = documentUpdateService;
        this.documentSnapshotService = documentSnapshotService;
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

    @MessageMapping("/document/{documentId}/edit-html")
    @SendTo("/topic/document/{documentId}/html-updates")
    public Map<String, Object> editDocumentHtml(@DestinationVariable Long documentId, 
                                               @Payload Map<String, Object> htmlMessage,
                                               SimpMessageHeaderAccessor headerAccessor) {
        
        try {
            System.out.println("Content length: " + (htmlMessage.get("content") != null ? htmlMessage.get("content").toString().length() : "null"));
            System.out.println("Timestamp: " + htmlMessage.get("timestamp"));
            
            // Get user from session attributes
            String username = (String) headerAccessor.getSessionAttributes().get("username");
            if (username == null) {
                throw new RuntimeException("User not authenticated for WebSocket session");
            }

            User currentUser = authenticationService.getCurrentUserByUsername(username);
            
            // Check if document exists and user has permission
            Document document = documentService.getDocumentInWorkspace(null, documentId)
                    .orElseThrow(() -> new RuntimeException("Document not found"));
            
            Role userRole = workspaceService.getUserRoleInWorkspace(document.getWorkspace().getId(), currentUser.getId());
            if (userRole == null || (userRole != Role.OWNER && userRole != Role.EDITOR)) {
                throw new RuntimeException("Only workspace owners and editors can edit documents");
            }

            return htmlMessage;
            
        } catch (Exception e) {
            System.err.println("Failed to process HTML content edit: " + e.getMessage());
            e.printStackTrace();
            throw e;
        }
    }

//    // Simple test endpoint to verify WebSocket routing works
//    @MessageMapping("/test/{documentId}")
//    @SendTo("/topic/test/{documentId}")
//    public Map<String, Object> testWebSocket(@DestinationVariable Long documentId,
//                                           @Payload Map<String, Object> testMessage) {
//        System.out.println("🧪 BACKEND: TEST MESSAGE RECEIVED for document: " + documentId);
//        System.out.println("🧪 BACKEND: Test payload: " + testMessage);
//
//        Map<String, Object> response = new HashMap<>();
//        response.put("documentId", documentId);
//        response.put("message", "Test response from backend");
//        response.put("timestamp", new java.util.Date().toString());
//        response.put("originalMessage", testMessage);
//
//        System.out.println("🧪 BACKEND: Sending test response: " + response);
//        return response;
//    }

    @MessageMapping("/document/{documentId}/edit")
    @SendTo("/topic/document/{documentId}/updates")
    public DocumentEditMessage editDocument(@DestinationVariable Long documentId, 
                                          @Payload DocumentEditMessage documentEditMessage,
                                          SimpMessageHeaderAccessor headerAccessor) {
        try {
            System.out.println("Update data length: " + (documentEditMessage.getUpdate() != null ? documentEditMessage.getUpdate().length() : "null"));
            System.out.println("Timestamp: " + documentEditMessage.getTimestamp());
            
            // Get user from session attributes
            String username = (String) headerAccessor.getSessionAttributes().get("username");
            if (username == null) {
                throw new RuntimeException("User not authenticated for WebSocket session");
            }

            User currentUser = authenticationService.getCurrentUserByUsername(username);
            
            // Check if document exists and user has permission
            Document document = documentService.getDocumentInWorkspace(null, documentId)
                .orElseThrow(() -> new RuntimeException("Document not found"));
            
            Role userRole = workspaceService.getUserRoleInWorkspace(document.getWorkspace().getId(), currentUser.getId());
            if (userRole == null || (userRole != Role.OWNER && userRole != Role.EDITOR)) {
                throw new RuntimeException("Only workspace owners or editors can edit documents");
            }
            
            System.out.println("Saving document update...");
            byte[] updateBytes = Base64.getDecoder().decode(documentEditMessage.getUpdate());
            documentUpdateService.saveUpdate(documentId, updateBytes);

            return documentEditMessage;
            
        } catch (Exception e) {
            System.err.println("Failed to process document edit: " + e.getMessage());
            e.printStackTrace();
            throw e;
        }
    }

    @MessageMapping("/document/{documentId}/snapshot")
    public DocumentSnapshot saveOrUpdateSnapshot(@DestinationVariable Long documentId, 
                                               @Payload DocumentSnapshotMessage documentSnapshotMessage,
                                               SimpMessageHeaderAccessor headerAccessor) {
        try {
            System.out.println("Snapshot data length: " + (documentSnapshotMessage.getSnapshot() != null ? documentSnapshotMessage.getSnapshot().length() : "null"));
            System.out.println("Timestamp: " + documentSnapshotMessage.getTimestamp());
            
            System.out.println("Getting current user from session...");
            
            // Get user from session attributes instead of SecurityContextHolder
            String username = (String) headerAccessor.getSessionAttributes().get("username");
            if (username == null) {
                throw new RuntimeException("No authenticated user found in session");
            }

            User currentUser = authenticationService.getCurrentUserByUsername(username);
            
            System.out.println("Finding document...");
            Document document = documentService.getDocumentInWorkspace(null, documentId).orElseThrow(() -> new RuntimeException("Document not found"));
            
            System.out.println("Checking user role...");
            Role userRole = workspaceService.getUserRoleInWorkspace(document.getWorkspace().getId(), currentUser.getId());
            
            if (userRole == null || (userRole != Role.OWNER && userRole != Role.EDITOR)) {
                throw new RuntimeException("Only workspace owners or editors can save snapshots");
            }
            
            System.out.println("Decoding snapshot...");
        byte[] snapshotBytes = Base64.getDecoder().decode(documentSnapshotMessage.getSnapshot());
            System.out.println("Decoded snapshot bytes length: " + snapshotBytes.length);
            
            System.out.println("Deleting old updates...");
        documentUpdateService.deleteUpdatesForDocument(documentId);
            
            System.out.println("Saving snapshot...");
            DocumentSnapshot savedSnapshot = documentSnapshotService.saveOrUpdateSnapshot(documentId, snapshotBytes);
            
            System.out.println("Snapshot saved successfully");
            return savedSnapshot;
        } catch (Exception e) {
            System.err.println("Failed to save snapshot: " + e.getMessage());
            e.printStackTrace();
            throw e;
        }
    }

    @GetMapping("/documents/{documentId}/state")
    public ResponseEntity<?> getDocumentState(@PathVariable Long documentId) {
        try {
            User currentUser = getCurrentUser();
            
            // Get document to find workspace
            Document document = documentService.getDocumentInWorkspace(null, documentId)
                    .orElseThrow(() -> new RuntimeException("Document not found"));
            
            Long workspaceId = document.getWorkspace().getId();
            
            // Check if user is a member of the workspace
            Role userRole = workspaceService.getUserRoleInWorkspace(workspaceId, currentUser.getId());
            if (userRole == null) {
                return new ResponseEntity<>("Access denied: Not a workspace member", HttpStatus.FORBIDDEN);
            }
            
        DocumentSnapshot documentSnapshot = documentSnapshotService.loadSnapshot(documentId);
        String snapshot = null;
        if (documentSnapshot != null && documentSnapshot.getSnapshot() != null) {
            snapshot = Base64.getEncoder().encodeToString(documentSnapshot.getSnapshot());
        }

            List<DocumentUpdate> documentUpdates = documentUpdateService.getUpdatesForDocument(documentId);
            List<String> updates = documentUpdates.stream()
                    .map(documentUpdate -> Base64.getEncoder().encodeToString(documentUpdate.getUpdate()))
                    .toList();

            return ResponseEntity.ok(new DocumentStateResponse(snapshot, updates));
        } catch (Exception e) {
            return new ResponseEntity<>(e.getMessage(), HttpStatus.BAD_REQUEST);
        }
    }
}
