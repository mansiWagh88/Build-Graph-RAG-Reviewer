package com.resume.buildgrapragviewer;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AppUserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final JwtEncoder jwtEncoder;

    public AuthController(AppUserRepository users,
                          PasswordEncoder passwordEncoder,
                          JwtEncoder jwtEncoder) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.jwtEncoder = jwtEncoder;
    }

    public record Credentials(String username, String password) {}

    @PostMapping("/register")
    public Map<String, String> register(@RequestBody Credentials c) {
        if (c.username() == null || !c.username().matches("[A-Za-z0-9_]{3,30}")
                || c.password() == null || c.password().length() < 8
                || c.password().length() > 64) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Username: 3-30 letters or numbers. Password: 8-64 characters.");
        }
        String username = c.username().toLowerCase();
        if (users.existsById(username)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username is taken.");
        }
        users.save(new AppUser(username, passwordEncoder.encode(c.password())));
        return token(username);
    }

    @PostMapping("/login")
    public Map<String, String> login(@RequestBody Credentials c) {
        AppUser user = c.username() == null ? null
                : users.findById(c.username().toLowerCase()).orElse(null);
        if (user == null || c.password() == null
                || !passwordEncoder.matches(c.password(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "Wrong username or password.");
        }
        return token(user.getUsername());
    }

    private Map<String, String> token(String username) {
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(username)
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plus(1, ChronoUnit.HOURS))
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String jwt = jwtEncoder.encode(JwtEncoderParameters.from(header, claims))
                .getTokenValue();
        return Map.of("token", jwt);
    }
}