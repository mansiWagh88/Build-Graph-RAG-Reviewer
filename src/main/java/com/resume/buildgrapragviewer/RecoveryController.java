package com.resume.buildgrapragviewer;

import org.springframework.data.neo4j.core.Neo4jClient;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.util.Map;
import java.util.UUID;

@RestController
public class RecoveryController {

    private final Neo4jClient neo4j;
    private final PasswordEncoder encoder;

    public RecoveryController(Neo4jClient neo4j, PasswordEncoder encoder) {
        this.neo4j = neo4j;
        this.encoder = encoder;
    }

    // Signed-in users only
    @PostMapping("/api/code/recovery-code")
    public Map<String, String> create(Principal user) {
        String code = UUID.randomUUID().toString().replace("-", "");
        boolean saved = neo4j.query("MATCH (u:AppUser {username: $name}) SET u.recoveryHash = $hash RETURN u.username AS name")
                .bind(user.getName()).to("name")
                .bind(encoder.encode(code)).to("hash")
                .fetch().first().isPresent();
        if (!saved) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        return Map.of("code", code);
    }

    @PostMapping("/api/auth/reset")
    public void reset(@RequestBody Map<String, String> body) {
        String name = body.getOrDefault("username", "").trim().toLowerCase();
        String code = body.getOrDefault("code", "").trim();
        String password = body.getOrDefault("password", "");
        if (password.length() < 8 || password.length() > 64) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        var row = neo4j.query("MATCH (u:AppUser {username: $name}) RETURN u.recoveryHash AS hash")
                .bind(name).to("name").fetch().first();
        Object hash = row.map(r -> r.get("hash")).orElse(null);
        if (hash == null || !encoder.matches(code, hash.toString())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        neo4j.query("MATCH (u:AppUser {username: $name}) SET u.passwordHash = $password REMOVE u.recoveryHash")
                .bind(name).to("name")
                .bind(encoder.encode(password)).to("password")
                .run();
    }
}