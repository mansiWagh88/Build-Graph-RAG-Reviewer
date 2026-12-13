
package com.resume.buildgrapragviewer;

import org.springframework.data.neo4j.repository.Neo4jRepository;

public interface CodeFileRepository extends Neo4jRepository<CodeFile, String> {
}

