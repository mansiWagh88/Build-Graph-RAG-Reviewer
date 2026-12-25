package com.resume.buildgrapragviewer;

import org.springframework.data.neo4j.core.Neo4jClient;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class ChangeImpactService {

    private final Neo4jClient neo4jClient;

    public ChangeImpactService(Neo4jClient neo4jClient) {
        this.neo4jClient = neo4jClient;
    }

    public List<Map<String, Object>> predictImpact(String methodName, String owner) {
        return new ArrayList<>(
                neo4jClient.query("""
                    MATCH (changed:CodeMethod {methodName: $methodName})
                    WHERE changed.id STARTS WITH $owner + '::'
                    MATCH path = (caller:CodeMethod)-[:CALLS*1..5]->(changed)
                    WHERE caller.id STARTS WITH $owner + '::'
                    RETURN DISTINCT
                        caller.className AS className,
                        caller.methodName AS methodName,
                        length(path) AS distance
                    ORDER BY distance
                    """)
                        .bind(methodName).to("methodName")
                        .bind(owner).to("owner")
                        .fetch()
                        .all()
        );
    }
}