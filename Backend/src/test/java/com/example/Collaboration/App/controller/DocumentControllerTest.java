package com.example.Collaboration.App.controller;

import com.example.Collaboration.App.BaseIntegrationTest;
import com.example.Collaboration.App.entity.Role;
import com.example.Collaboration.App.entity.User;
import com.example.Collaboration.App.entity.Workspace;
import com.example.Collaboration.App.entity.WorkspaceMember;
import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class DocumentControllerTest extends BaseIntegrationTest {

    private String ownerToken;
    private String viewerToken;
    private String editorToken;
    private Long   workspaceId;

    @BeforeEach
    void setupWorkspace() throws Exception {
        // Register one user per role level so each permission path can be tested
        ownerToken  = registerAndGetToken("owner",  "Password1!");
        viewerToken = registerAndGetToken("viewer", "Password1!");
        editorToken = registerAndGetToken("editor", "Password1!");

        workspaceId = createWorkspaceViaApi(ownerToken, "Doc Workspace");

        // Add viewer and editor memberships directly via repository to avoid
        // repeating the invitation flow in every test
        Workspace workspace = workspaceRepository.findById(workspaceId).orElseThrow();
        User viewer = userRepository.findByUsername("viewer").orElseThrow();
        User editor = userRepository.findByUsername("editor").orElseThrow();

        workspaceMemberRepository.save(new WorkspaceMember(workspace, viewer, Role.VIEWER));
        workspaceMemberRepository.save(new WorkspaceMember(workspace, editor, Role.EDITOR));
    }

    // Creates a document as the owner and returns its ID
    private Long createDocumentAsOwner(String name) throws Exception {
        Map<String, Object> body = Map.of("name", name);

        String response = mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/documents")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        return objectMapper.readValue(response, JsonNode.class).get("id").asLong();
    }

    @Test
    void getDocuments_returnsAllDocumentsInWorkspace() throws Exception {
        // Create two documents
        createDocumentAsOwner("Doc A");
        createDocumentAsOwner("Doc B");

        // Any authenticated member should be able to list documents
        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId + "/documents")
                .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));
    }

    @Test
    void getDocuments_withNameFilter_returnsMatchingDocuments() throws Exception {
        // Create two documents with different names
        createDocumentAsOwner("Design Doc");
        createDocumentAsOwner("Meeting Notes");

        // Filter by "Design" should match only one document
        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId + "/documents?name=Design")
                .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].name").value("Design Doc"));
    }

    @Test
    void createDocument_asOwner_returns201WithCreatorSet() throws Exception {
        Map<String, Object> body = Map.of("name", "Owner's Document");

        // Owners have at least editor-level permissions, so creation must succeed
        mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/documents")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Owner's Document"))
                // The controller sets createdBy to the authenticated user
                .andExpect(jsonPath("$.createdBy.username").value("owner"));
    }

    @Test
    void createDocument_asEditor_returns201() throws Exception {
        Map<String, Object> body = Map.of("name", "Editor's Document");

        // Members must have EDITOR role to create documents
        mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/documents")
                .header("Authorization", "Bearer " + editorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Editor's Document"));
    }

    @Test
    void createDocument_asViewer_returnsForbidden() throws Exception {
        Map<String, Object> body = Map.of("name", "Viewer Attempt");

        // VIEWER role is read-only; the controller must return 403
        mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/documents")
                .header("Authorization", "Bearer " + viewerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isForbidden());
    }

    @Test
    void updateDocumentName_asOwner_returnsUpdatedDocument() throws Exception {
        // Create a document to rename
        Long docId = createDocumentAsOwner("Original Name");

        Map<String, Object> body = Map.of("name", "Renamed");

        // Owners are permitted to update document names
        mockMvc.perform(put("/api/v1/workspaces/" + workspaceId + "/documents/" + docId)
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Renamed"));
    }

    @Test
    void updateDocumentName_asEditor_returnsUpdatedDocument() throws Exception {
        Long docId = createDocumentAsOwner("Original Name");

        Map<String, Object> body = Map.of("name", "Editor Renamed");

        // Members must have EDITOR role to rename documents
        mockMvc.perform(put("/api/v1/workspaces/" + workspaceId + "/documents/" + docId)
                .header("Authorization", "Bearer " + editorToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Editor Renamed"));
    }

    @Test
    void updateDocumentName_asViewer_returnsForbidden() throws Exception {
        Long docId = createDocumentAsOwner("Original Name");

        Map<String, Object> body = Map.of("name", "Viewer Rename Attempt");

        // Members with VIEWER role are not allowed to rename documents
        mockMvc.perform(put("/api/v1/workspaces/" + workspaceId + "/documents/" + docId)
                .header("Authorization", "Bearer " + viewerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isForbidden());
    }

    @Test
    void deleteDocument_asOwner_returns204AndDocumentIsGone() throws Exception {
        Long docId = createDocumentAsOwner("To Delete");

        // Only the workspace owner is allowed to delete documents
        mockMvc.perform(delete("/api/v1/workspaces/" + workspaceId + "/documents/" + docId)
                .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isNoContent());

        // Confirm the document no longer exists
        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId + "/documents/" + docId)
                .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isNotFound());
    }

    @Test
    void deleteDocument_asEditor_returnsForbidden() throws Exception {
        Long docId = createDocumentAsOwner("Editor Cannot Delete");

        // Editors can create/rename documents but only the owner can delete them
        mockMvc.perform(delete("/api/v1/workspaces/" + workspaceId + "/documents/" + docId)
                .header("Authorization", "Bearer " + editorToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void deleteDocument_asViewer_returnsForbidden() throws Exception {
        Long docId = createDocumentAsOwner("Viewer Cannot Delete");

        // Viewers have read-only access, so the deletion request must be rejected
        mockMvc.perform(delete("/api/v1/workspaces/" + workspaceId + "/documents/" + docId)
                .header("Authorization", "Bearer " + viewerToken))
                .andExpect(status().isForbidden());
    }
}
