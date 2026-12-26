package com.resume.buildgrapragviewer;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.neo4j.core.Neo4jClient;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.security.SecureRandom;
import java.util.List;
import java.util.Map;

@RestController
public class RecoveryController {

    private final Neo4jClient neo4j;
    private final PasswordEncoder encoder;
    private final SecureRandom random = new SecureRandom();

    @Value("${BREVO_API_KEY:}")
    private String apiKey;

    @Value("${MAIL_FROM:}")
    private String from;

    public RecoveryController(Neo4jClient neo4j, PasswordEncoder encoder) {
        this.neo4j = neo4j;
        this.encoder = encoder;
    }

    @PostMapping("/api/code/recovery-email")
    public void saveEmail(@RequestBody Map<String, String> body, Principal user) {
        String email = body.getOrDefault("email", "").trim();
        if (email.length() > 254 || !email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        boolean saved = neo4j.query("MATCH (u:AppUser {username: $name}) SET u.email = $email RETURN u.username AS name")
                .bind(user.getName()).to("name")
                .bind(email).to("email")
                .fetch().first().isPresent();
        if (!saved) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    @PostMapping("/api/auth/forgot")
    public void forgot(@RequestBody Map<String, String> body) {
        String code = String.format("%06d", random.nextInt(1_000_000));
        long now = System.currentTimeMillis();
        var row = neo4j.query("""
                MATCH (u:AppUser {username: $name})
                WHERE u.email IS NOT NULL AND coalesce(u.resetSent, 0) < $now - 60000
                SET u.resetHash = $hash, u.resetSent = $now,
                    u.resetExpires = $now + 600000, u.resetTries = 0
                RETURN u.email AS email
                """)
                .bind(body.getOrDefault("username", "").trim().toLowerCase()).to("name")
                .bind(now).to("now")
                .bind(encoder.encode(code)).to("hash")
                .fetch().first();
        row.ifPresent(r -> send(r.get("email").toString(), code));
    }

    private void send(String to, String code) {
        try {
            RestClient.create().post()
                    .uri("https://api.brevo.com/v3/smtp/email")
                    .header("api-key", apiKey)
                    .body(Map.of(
                            "sender", Map.of("name", "GraphRAG", "email", from),
                            "to", List.of(Map.of("email", to)),
                            "subject", "Your GraphRAG password code",
                            "textContent", "Your code is " + code + ". It expires in 10 minutes."))
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientException e) {
            System.err.println("Email failed: " + e.getMessage());
        }
    }

    @PostMapping("/api/auth/reset")
    public void reset(@RequestBody Map<String, String> body) {
        String name = body.getOrDefault("username", "").trim().toLowerCase();
        String password = body.getOrDefault("password", "");
        if (password.length() < 8 || password.length() > 64) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        var row = neo4j.query("""
                MATCH (u:AppUser {username: $name})
                WHERE u.resetHash IS NOT NULL AND u.resetExpires > $now AND u.resetTries < 5
                SET u.resetTries = u.resetTries + 1
                RETURN u.resetHash AS hash
                """)
                .bind(name).to("name")
                .bind(System.currentTimeMillis()).to("now")
                .fetch().first();
        if (row.isEmpty() || !encoder.matches(body.getOrDefault("code", "").trim(), row.get().get("hash").toString())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        neo4j.query("MATCH (u:AppUser {username: $name}) SET u.passwordHash = $password REMOVE u.resetHash, u.recoveryHash")
                .bind(name).to("name")
                .bind(encoder.encode(password)).to("password")
                .run();
    }
}