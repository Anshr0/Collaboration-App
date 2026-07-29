package com.example.Collaboration.App;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class CollaborationAppApplication {

	public static void main(String[] args) {
		SpringApplication.run(CollaborationAppApplication.class, args);
	}

}
