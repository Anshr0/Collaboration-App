package com.example.Collaboration.App;

import com.example.Collaboration.App.repository.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

// Loads the full Spring context with an in-memory H2 database (profile "test")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@AutoConfigureMockMvc
@ActiveProfiles("test")
public abstract class BaseIntegrationTest {

    @Autowired
    protected MockMvc mockMvc;

    @Autowired
    protected ObjectMapper objectMapper;

    @Autowired
    protected UserRepository userRepository;
    @Autowired
    protected WorkspaceRepository workspaceRepository;
    @Autowired
    protected WorkspaceMemberRepository workspaceMemberRepository;
    @Autowired
    protected InvitationRepository invitationRepository;
    @Autowired
    protected DocumentSnapshotRepository documentSnapshotRepository;
    @Autowired
    protected DocumentUpdateRepository documentUpdateRepository;
    @Autowired
    protected DocumentRepository documentRepository;
    @Autowired
    protected ChatMessageRepository chatMessageRepository;
    @Autowired
    protected TokenRepository tokenRepository;

    // Wipe all tables before each test
    @BeforeEach
    void clearDatabase() {
        chatMessageRepository.deleteAll();
        invitationRepository.deleteAll();
        documentSnapshotRepository.deleteAll();
        documentUpdateRepository.deleteAll();
        documentRepository.deleteAll();
        workspaceMemberRepository.deleteAll();
        workspaceRepository.deleteAll();
        tokenRepository.deleteAll();
        userRepository.deleteAll();
    }

    // ── Shared helpers ────────────────────────────────────────────────────────

    /**
     * Calls POST /api/v1/auth/register and returns the access token from the
     * response.  firstName/lastName default to "Test User" so callers only
     * need to supply the credentials they care about.
     */
    protected String registerAndGetToken(String username, String password) throws Exception {
        Map<String, Object> body = Map.of(
                "username",  username,
                "password",  password,
                "firstName", "Test",
                "lastName",  "User"
        );

        // Register the user; the endpoint is public so no auth header is needed
        String response = mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        // Extract the access token from the AuthenticationResponse JSON
        return objectMapper.readValue(response, JsonNode.class)
                           .get("accessToken").asText();
    }

    /**
     * Calls POST /api/v1/workspaces as the given user and returns the new
     * workspace's ID.
     */
    protected Long createWorkspaceViaApi(String token, String name) throws Exception {
        Map<String, Object> body = Map.of("name", name);

        String response = mockMvc.perform(post("/api/v1/workspaces")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        return objectMapper.readValue(response, JsonNode.class).get("id").asLong();
    }
}
