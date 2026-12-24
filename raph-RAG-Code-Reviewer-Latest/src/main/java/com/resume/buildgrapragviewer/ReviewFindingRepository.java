
package com.resume.buildgrapragviewer;

import org.springframework.data.neo4j.repository.Neo4jRepository;

public interface ReviewFindingRepository extends Neo4jRepository<ReviewFinding, String> {
}

