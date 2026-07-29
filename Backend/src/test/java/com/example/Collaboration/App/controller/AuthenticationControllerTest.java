package com.example.Collaboration.App.controller;

import com.example.Collaboration.App.BaseIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class AuthenticationControllerTest extends BaseIntegrationTest {

    @Test
    void register_newUser_returnsAccessAndRefreshTokens() throws Exception {
        Map<String, Object> body = Map.of(
                "username",  "johndoe",
                "password",  "Password1!",
                "firstName", "John",
                "lastName",  "Doe"
        );

        // POST to the public /register endpoint with a complete, valid payload
        mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                // Expect 200 OK and both token fields populated in the response body
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty());
    }

    @Test
    void register_duplicateUsername_returnsConflict() throws Exception {
        Map<String, Object> body = Map.of(
                "username",  "johndoe",
                "password",  "Password1!",
                "firstName", "John",
                "lastName",  "Doe"
        );

        // First registration creates the user successfully
        mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk());

        // A second attempt with the same username must be rejected
        mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isConflict());
    }

    @Test
    void authenticate_validCredentials_returnsTokens() throws Exception {
        // Pre-condition: the user must already exist
        registerAndGetToken("johndoe", "Password1!");

        Map<String, Object> loginBody = Map.of(
                "username", "johndoe",
                "password", "Password1!"
        );

        // POST to /authenticate with the correct username and password
        mockMvc.perform(post("/api/v1/auth/authenticate")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(loginBody)))
                // Expect a new access and refresh upon successful authentication
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty());
    }

    @Test
    void authenticate_wrongPassword_returnsUnauthorized() throws Exception {
        // Create the user first so the username is valid
        registerAndGetToken("johndoe", "Password1!");

        Map<String, Object> loginBody = Map.of(
                "username", "johndoe",
                "password", "WrongPassword!"
        );

        // Providing an incorrect password should trigger a 401 from Spring Security
        mockMvc.perform(post("/api/v1/auth/authenticate")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(loginBody)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void getMe_withValidToken_returnsAuthenticatedUserData() throws Exception {
        // Register and get the access token for use as a Bearer credential
        String token = registerAndGetToken("johndoe", "Password1!");

        // GET /me with a valid token must return the user record that owns the token
        mockMvc.perform(get("/api/v1/auth/me")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                // Confirm the returned user is the one we registered
                .andExpect(jsonPath("$.username").value("johndoe"))
                .andExpect(jsonPath("$.firstName").value("Test"))
                .andExpect(jsonPath("$.lastName").value("User"));
    }

    @Test
    void getMe_withoutToken_returnsUnauthorized() throws Exception {
        // The JWT filter must reject requests to /me that carry no Bearer token
        mockMvc.perform(get("/api/v1/auth/me"))
                .andExpect(status().isUnauthorized());
    }
}
