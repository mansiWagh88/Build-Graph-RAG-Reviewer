package com.resume.buildgrapragviewer;

import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class GoogleAuthController {

    private static final String CLIENT_ID =
            "411335291591-o3is7u3a3keubfnq53o7qsm05lcfgrtj.apps.googleusercontent.com";

    private final JwtEncoder jwtEncoder;
    private final NimbusJwtDecoder googleDecoder = NimbusJwtDecoder
            .withJwkSetUri("https://www.googleapis.com/oauth2/v3/certs")
            .build();

    public GoogleAuthController(JwtEncoder jwtEncoder) {
        this.jwtEncoder = jwtEncoder;

        // Accept only tokens that Google issued for this website
        OAuth2TokenValidator<Jwt> fromGoogle = jwt -> {
            String issuer = jwt.getClaimAsString("iss");
            boolean valid = ("https://accounts.google.com".equals(issuer)
                    || "accounts.google.com".equals(issuer))
                    && jwt.getAudience().contains(CLIENT_ID)
                    && jwt.getExpiresAt() != null;
            return valid ? OAuth2TokenValidatorResult.success()
                    : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token"));
        };
        googleDecoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefault(), fromGoogle));
    }

    @PostMapping("/google")
    public Map<String, String> google(@RequestBody Map<String, String> body) {
        Jwt googleToken;
        try {
            googleToken = googleDecoder.decode(body.get("credential"));
        } catch (JwtException | IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Google sign-in failed.");
        }

        // The hyphen keeps Google accounts separate from password usernames
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject("google-" + googleToken.getSubject())
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plus(1, ChronoUnit.HOURS))
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return Map.of("token",
                jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue());
    }
}