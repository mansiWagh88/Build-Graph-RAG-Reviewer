package com.resume.buildgrapragviewer;

import org.springframework.data.neo4j.repository.Neo4jRepository;
import org.springframework.data.neo4j.repository.query.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Map;
import java.util.Optional;

public interface CodeMethodRepository
        extends Neo4jRepository<CodeMethod, String> {

    Optional<CodeMethod> findByMethodNameAndClassName(
            String methodName,
            String className
    );

    @Query("""
        MATCH (m:CodeMethod)
        WHERE m.id STARTS WITH $owner + '::'
        OPTIONAL MATCH (m)-[:CALLS]->(called:CodeMethod)
        WHERE called.id STARTS WITH $owner + '::'
        RETURN {
            sourceId: m.id,
            sourceClass: m.className,
            sourceMethod: m.methodName,
            targetId: called.id,
            targetClass: called.className,
            targetMethod: called.methodName
        } AS row
        ORDER BY row.sourceId
        """)
    List<Map<String, Object>> findCallGraph(@Param("owner") String owner);

    @Query("""
        MATCH (changed:CodeMethod {id: $methodId})
        WHERE changed.id STARTS WITH $owner + '::'
        OPTIONAL MATCH (caller:CodeMethod)-[:CALLS*1..5]->(changed)
        WHERE caller.id STARTS WITH $owner + '::'
        WITH changed, collect(DISTINCT caller) AS callers
        RETURN {
            methodId: changed.id,
            methodName: changed.methodName,
            affectedMethods: [m IN callers WHERE m IS NOT NULL | {
                id: m.id,
                className: m.className,
                methodName: m.methodName
            }]
        } AS row
        """)
    List<Map<String, Object>> findAffectedMethodsById(
            @Param("methodId") String methodId,
            @Param("owner") String owner);
}