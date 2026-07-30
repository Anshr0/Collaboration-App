package com.example.Collaboration.App;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

// Use the "test" profile (H2 in-memory DB, dummy secrets) so this doesn't depend on
// real datasource/JWT env vars being present, unlike the default profile.
@SpringBootTest
@ActiveProfiles("test")
class CollaborationAppApplicationTests {

	@Test
	void contextLoads() {
	}

}
