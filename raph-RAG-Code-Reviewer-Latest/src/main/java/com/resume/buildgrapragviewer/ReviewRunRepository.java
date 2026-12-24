
package com.resume.buildgrapragviewer;

import org.springframework.data.neo4j.repository.Neo4jRepository;

public interface ReviewRunRepository
        extends Neo4jRepository<ReviewRun, String> {
}
