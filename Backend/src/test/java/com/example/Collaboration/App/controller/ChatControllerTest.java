package com.example.Collaboration.App.controller;

import com.example.Collaboration.App.BaseIntegrationTest;
import com.example.Collaboration.App.entity.ChatMessage;
import com.example.Collaboration.App.entity.User;
import com.example.Collaboration.App.entity.Workspace;
import com.example.Collaboration.App.entity.WorkspaceMember;
import com.example.Collaboration.App.service.ChatService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.LocalDateTime;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class ChatControllerTest extends BaseIntegrationTest {

    @Autowired
    private ChatService chatService;

    private String memberToken;
    private String nonMemberToken;
    private Long   workspaceId;
    private WorkspaceMember ownerMember;

    @BeforeEach
    void setupChat() throws Exception {
        // Register a user who will join the workspace and a user who will not
        memberToken    = registerAndGetToken("member",    "Password1!");
        nonMemberToken = registerAndGetToken("nonmember", "Password1!");

        workspaceId = createWorkspaceViaApi(memberToken, "Chat Workspace");

        User member = userRepository.findByUsername("member").orElseThrow();
        ownerMember = workspaceMemberRepository
                .findWorkspaceMemberByWorkspaceIdAndUserId(workspaceId, member.getId())
                .orElseThrow();
    }

    @Test
    void getChatMessages_asMember_returnsEmptyListWhenNoMessages() throws Exception {
        // A member in a workspace with no messages sent should receive an empty array
        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId + "/messages")
                .header("Authorization", "Bearer " + memberToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void getChatMessages_asMember_returnsPersistedMessages() throws Exception {
        // Seed a message directly through the service (WebSocket path is not tested here)
        Workspace workspace = workspaceRepository.findById(workspaceId).orElseThrow();
        ChatMessage msg = new ChatMessage(workspace, ownerMember, "Hello world");
        msg.setSentAt(LocalDateTime.now());
        chatService.saveChatMessage(msg);

        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId + "/messages")
                .header("Authorization", "Bearer " + memberToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].content").value("Hello world"))
                .andExpect(jsonPath("$[0].senderUsername").value("member"));
    }

    @Test
    void getChatMessages_asNonMember_returnsForbidden() throws Exception {
        // Non-members are rejected with 403 Forbidden before any data is returned
        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId + "/messages")
                .header("Authorization", "Bearer " + nonMemberToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void getChatMessages_withoutToken_returnsUnauthorized() throws Exception {
        // Requests without a Bearer token must be rejected before reaching the controller
        mockMvc.perform(get("/api/v1/workspaces/" + workspaceId + "/messages"))
                .andExpect(status().isUnauthorized());
    }
}
