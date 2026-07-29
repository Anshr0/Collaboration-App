package com.example.Collaboration.App;

import com.example.Collaboration.App.ratelimit.BucketRegistry;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;

import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@TestPropertySource(properties = {
        "app.rate-limit.auth.capacity=2",
        "app.rate-limit.auth.refill-period-seconds=60",
        "app.rate-limit.general.capacity=2",
        "app.rate-limit.general.refill-period-seconds=60"
})
class RateLimitFilterIntegrationTest extends BaseIntegrationTest {

    @Autowired
    private BucketRegistry bucketRegistry;

    @BeforeEach
    void resetBuckets() {
        bucketRegistry.reset();
    }

    @Test
    void authEndpoint_exceedingCapacity_returnsTooManyRequests() throws Exception {
        Map<String, Object> loginBody = Map.of(
                "username", "nonexistent",
                "password", "WrongPassword1!"
        );

        // First 2 requests (the overridden AUTH capacity) are allowed through and rejected on credentials, not rate limit
        for (int i = 0; i < 2; i++) {
            mockMvc.perform(post("/api/v1/auth/authenticate")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(loginBody)))
                    .andExpect(status().isUnauthorized());
        }

        // The 3rd request within the same window must be throttled
        mockMvc.perform(post("/api/v1/auth/authenticate")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(loginBody)))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.error").value("Too Many Requests"));
    }

    @Test
    void generalEndpoint_keyedPerUser_exceedingCapacityReturnsTooManyRequests() throws Exception {
        String token = registerAndGetToken("ratelimituser", "Password1!");

        // First 2 requests (the overridden GENERAL capacity) succeed
        for (int i = 0; i < 2; i++) {
            mockMvc.perform(get("/api/v1/auth/me")
                    .header("Authorization", "Bearer " + token))
                    .andExpect(status().isOk());
        }

        // The 3rd authenticated request against the same user-keyed bucket is throttled
        mockMvc.perform(get("/api/v1/auth/me")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
    }
}
