package com.sangofiora.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@EnableScheduling
@SpringBootApplication
public class SangofioraBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(SangofioraBackendApplication.class, args);
	}

}
