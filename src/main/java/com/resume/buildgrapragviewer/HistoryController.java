package com.resume.buildgrapragviewer;

import org.springframework.data.neo4j.core.Neo4jClient;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.Collection;
import java.util.Map;

@RestController
@RequestMapping("/api/code/history")
public class HistoryController {

    private final Neo4jClient neo4j;

    public HistoryController(Neo4jClient neo4j) {
        this.neo4j = neo4j;
    }

    @PostMapping
    public void save(@RequestBody Map<String, String> body, Principal user) {
        String content = body.getOrDefault("content", "");
        if (content.isBlank() || content.length() > 50000) return;

        neo4j.query("CREATE (:History {owner: $owner, content: $content, createdAt: toString(datetime())})")
                .bind(user.getName()).to("owner")
                .bind(content).to("content")
                .run();

        // Keep only the newest 20
        neo4j.query("MATCH (h:History {owner: $owner}) WITH h ORDER BY h.createdAt DESC SKIP 20 DELETE h")
                .bind(user.getName()).to("owner")
                .run();
    }

    @GetMapping
    public Collection<Map<String, Object>> list(Principal user) {
        return neo4j.query("MATCH (h:History {owner: $owner}) RETURN h.content AS content, h.createdAt AS createdAt ORDER BY h.createdAt DESC")
                .bind(user.getName()).to("owner")
                .fetch().all();
    }
}