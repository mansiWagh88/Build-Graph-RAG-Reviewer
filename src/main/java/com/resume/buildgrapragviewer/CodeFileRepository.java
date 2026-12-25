package com.resume.buildgrapragviewer;

import org.springframework.data.neo4j.repository.Neo4jRepository;
import org.springframework.data.neo4j.repository.query.Query;
import org.springframework.data.repository.query.Param;

public interface CodeFileRepository extends Neo4jRepository<CodeFile, String> {

    @Query("""
        MATCH (n)
        WHERE (n:CodeFile OR n:CodeMethod) AND n.id STARTS WITH $owner + '::'
        DETACH DELETE n
        """)
    void deleteWorkspace(@Param("owner") String owner);
}