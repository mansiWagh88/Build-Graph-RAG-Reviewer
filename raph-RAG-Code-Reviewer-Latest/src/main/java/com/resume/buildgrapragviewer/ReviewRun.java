
package com.resume.buildgrapragviewer;

import java.time.Instant;
import java.util.List;

import org.springframework.data.neo4j.core.schema.Id;
import org.springframework.data.neo4j.core.schema.Node;
import org.springframework.data.neo4j.core.schema.Property;
import org.springframework.data.neo4j.core.schema.Relationship;

@Node("ReviewRun")
public class ReviewRun {

    @Id
    private String id;

    @Property("createdAt")
    private String createdAt;

    @Relationship(
            type = "HAS_FINDING",
            direction = Relationship.Direction.OUTGOING
    )
    private List<ReviewFinding> findings;

    public ReviewRun() {
    }

    public ReviewRun(String id) {
        this.id = id;
        this.createdAt = Instant.now().toString();
    }

    public String getId() {
        return id;
    }

    public String getCreatedAt() {
        return createdAt;
    }

    public List<ReviewFinding> getFindings() {
        return findings;
    }

    public void setFindings(List<ReviewFinding> findings) {
        this.findings = findings;
    }
}
