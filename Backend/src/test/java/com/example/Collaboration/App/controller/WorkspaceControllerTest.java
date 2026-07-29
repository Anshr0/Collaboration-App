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

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class WorkspaceControllerTest extends BaseIntegrationTest {

    private String ownerToken;
    private String viewerToken;
    private Long   workspaceId;

    @BeforeEach
    void setupUsers() throws Exception {
        ownerToken  = registerAndGetToken("owner",  "Password1!");
        viewerToken = registerAndGetToken("viewer", "Password1!");
        workspaceId = createWorkspaceViaApi(ownerToken, "My Workspace");
    }

    @Test
    void getWorkspaces_returnsOnlyCurrentUserWorkspaces() throws Exception {
        // The owner already has one workspace from setupUsers().
        // Verify the owner sees exactly that one workspace
        mockMvc.perform(get("/api/v1/workspaces")
                .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].name").value("My Workspace"));

        // The viewer is not a member of any workspace, so they should see an empty list
        mockMvc.perform(get("/api/v1/workspaces")
                .header("Authorization", "Bearer " + viewerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void getWorkspaces_withNameFilter_returnsMatchingWorkspaces() throws Exception {
        // Add a second workspace to ensure filtering narrows the results
        createWorkspaceViaApi(ownerToken, "Another Workspace");

        // Filtering by "My" should match only the first workspace
        mockMvc.perform(get("/api/v1/workspaces?name=My")
                .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].name").value("My Workspace"));
    }

    @Test
    void createWorkspace_setsOwnerAndCreatesOwnerMembership() throws Exception {
        Map<String, Object> body = Map.of("name", "Brand New Workspace");

        String response = mockMvc.perform(post("/api/v1/workspaces")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                // The controller must set the authenticated user as the owner
                .andExpect(jsonPath("$.name").value("Brand New Workspace"))
                .andExpect(jsonPath("$.owner.username").value("owner"))
                .andReturn().getResponse().getContentAsString();

        Long newId = objectMapper.readValue(response, JsonNode.class).get("id").asLong();

        // Verify the service also created a WorkspaceMember row with role OWNER
        boolean hasOwnerMembership = workspaceMemberRepository
                .findWorkspaceMembersByWorkspaceId(newId)
                .stream()
                .anyMatch(m -> m.getRole() == Role.OWNER
                        && m.getUser().getUsername().equals("owner"));
        assertTrue(hasOwnerMembership);
    }

    @Test
    void getWorkspace_byValidId_returnsWorkspace() throws Exception {
        // Fetching a workspace by its correct ID should return its data
        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId)
                .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(workspaceId))
                .andExpect(jsonPath("$.name").value("My Workspace"));
    }

    @Test
    void getWorkspace_byUnknownId_returns404() throws Exception {
        // No workspace exists with ID 99999; the controller must respond with 404
        mockMvc.perform(get("/api/v1/workspaces/99999")
                .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isNotFound());
    }

    @Test
    void updateWorkspace_asOwner_returnsUpdatedWorkspace() throws Exception {
        Map<String, Object> body = Map.of("name", "Updated Name");

        // The workspace owner is allowed to rename the workspace
        mockMvc.perform(put("/api/v1/workspaces/" + workspaceId)
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Updated Name"));
    }

    @Test
    void updateWorkspace_asNonOwner_returnsForbidden() throws Exception {
        Map<String, Object> body = Map.of("name", "Hacked Name");

        // A user who is not the owner must receive 403 when attempting a rename
        mockMvc.perform(put("/api/v1/workspaces/" + workspaceId)
                .header("Authorization", "Bearer " + viewerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isForbidden());
    }

    @Test
    void deleteWorkspace_asOwner_returns204AndWorkspaceIsGone() throws Exception {
        // The owner is permitted to delete their own workspace
        mockMvc.perform(delete("/api/v1/workspaces/" + workspaceId)
                .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isNoContent());

        // Confirm the workspace no longer exists in the database
        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId)
                .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isNotFound());
    }

    @Test
    void deleteWorkspace_asNonOwner_returnsForbidden() throws Exception {
        // A user who is not the owner is not able to delete the workspace
        mockMvc.perform(delete("/api/v1/workspaces/" + workspaceId)
                .header("Authorization", "Bearer " + viewerToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void getWorkspaceMembers_returnsOwnerAsSoleMember() throws Exception {
        // Right after creation the only member should be the owner with role OWNER
        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId + "/members")
                .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].role").value("OWNER"))
                .andExpect(jsonPath("$[0].user.username").value("owner"));
    }

    @Test
    void updateMemberRole_asOwner_changesRoleSuccessfully() throws Exception {
        // Directly add a VIEWER membership for the viewer so there is a member
        // whose role can be changed without going through the invitation flow
        User viewer = userRepository.findByUsername("viewer").orElseThrow();
        Workspace workspace = workspaceRepository.findById(workspaceId).orElseThrow();
        workspaceMemberRepository.save(new WorkspaceMember(workspace, viewer, Role.VIEWER));

        Map<String, Object> body = Map.of("role", "EDITOR");

        // The owner changes the viewer's role to EDITOR; expect the updated member back
        mockMvc.perform(put("/api/v1/workspaces/" + workspaceId
                        + "/members/" + viewer.getId() + "/role")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("EDITOR"));
    }

    @Test
    void updateMemberRole_asNonOwner_returnsForbidden() throws Exception {
        // Add the viewer as a member first
        User viewer = userRepository.findByUsername("viewer").orElseThrow();
        Workspace workspace = workspaceRepository.findById(workspaceId).orElseThrow();
        workspaceMemberRepository.save(new WorkspaceMember(workspace, viewer, Role.VIEWER));

        Map<String, Object> body = Map.of("role", "EDITOR");

        // A non-owner is not allowed to change anyone's role
        mockMvc.perform(put("/api/v1/workspaces/" + workspaceId
                        + "/members/" + viewer.getId() + "/role")
                .header("Authorization", "Bearer " + viewerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isForbidden());
    }

    @Test
    void removeMember_asOwner_returns204AndMemberIsGone() throws Exception {
        // Add the viewer as a member to be removed
        User viewer = userRepository.findByUsername("viewer").orElseThrow();
        Workspace workspace = workspaceRepository.findById(workspaceId).orElseThrow();
        workspaceMemberRepository.save(new WorkspaceMember(workspace, viewer, Role.VIEWER));

        // Owner removes the viewer
        mockMvc.perform(delete("/api/v1/workspaces/" + workspaceId
                        + "/members/" + viewer.getId())
                .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isNoContent());

        // Confirm the membership is gone
        assertFalse(workspaceMemberRepository
                .findWorkspaceMemberByWorkspaceIdAndUserId(workspaceId, viewer.getId())
                .isPresent());
    }

    @Test
    void inviteUser_asOwner_createsInvitation() throws Exception {
        Map<String, Object> body = Map.of("usernameOrEmail", "viewer");

        // The owner invites the viewer by username; expect the new invitation in the response
        mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/invite")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.invitedUser.username").value("viewer"));
    }

    @Test
    void inviteUser_duplicateInvitation_returns400() throws Exception {
        Map<String, Object> body = Map.of("usernameOrEmail", "viewer");

        // First invite succeeds
        mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/invite")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated());

        // Sending the same invitation again must be rejected with 400
        mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/invite")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void inviteUser_asNonOwner_returnsForbidden() throws Exception {
        Map<String, Object> body = Map.of("usernameOrEmail", "owner");

        // Only the workspace owner may invite users; the viewer should get 403
        mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/invite")
                .header("Authorization", "Bearer " + viewerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isForbidden());
    }

    @Test
    void getPendingInvitations_returnsViewerInvitation() throws Exception {
        // Owner sends an invitation to the viewer
        Map<String, Object> inviteBody = Map.of("usernameOrEmail", "viewer");
        mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/invite")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(inviteBody)))
                .andExpect(status().isCreated());

        Long viewerId = userRepository.findByUsername("viewer").orElseThrow().getId();

        // GET /invitations/{viewerId} must include the invitation just created
        mockMvc.perform(get("/api/v1/workspaces/invitations/" + viewerId)
                .header("Authorization", "Bearer " + viewerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].workspace.id").value(workspaceId));
    }

    @Test
    void acceptInvitation_createsMembershipWithViewerRole() throws Exception {
        // Owner invites the viewer
        Map<String, Object> inviteBody = Map.of("usernameOrEmail", "viewer");
        mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/invite")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(inviteBody)))
                .andExpect(status().isCreated());

        User viewer = userRepository.findByUsername("viewer").orElseThrow();
        Long invitationId = invitationRepository
                .findInvitationsByInvitedUser(viewer).get(0).getId();

        // Viewer accepts the invitation; a VIEWER membership must be created
        mockMvc.perform(post("/api/v1/workspaces/invitations/" + invitationId + "/accept")
                .header("Authorization", "Bearer " + viewerToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("VIEWER"))
                .andExpect(jsonPath("$.user.username").value("viewer"));
    }

    @Test
    void declineInvitation_removesInvitationFromDatabase() throws Exception {
        // Owner invites the viewer
        Map<String, Object> inviteBody = Map.of("usernameOrEmail", "viewer");
        mockMvc.perform(post("/api/v1/workspaces/" + workspaceId + "/invite")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(inviteBody)))
                .andExpect(status().isCreated());

        User viewer = userRepository.findByUsername("viewer").orElseThrow();
        Long invitationId = invitationRepository
                .findInvitationsByInvitedUser(viewer).get(0).getId();

        // Viewer declines; expect 204 and no invitation remaining
        mockMvc.perform(post("/api/v1/workspaces/invitations/" + invitationId + "/decline")
                .header("Authorization", "Bearer " + viewerToken))
                .andExpect(status().isNoContent());

        // Confirm the invitation was deleted
        assertFalse(invitationRepository.findById(invitationId).isPresent());
    }
}
