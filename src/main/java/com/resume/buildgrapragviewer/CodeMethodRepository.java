
package com.resume.buildgrapragviewer;

import org.springframework.data.neo4j.repository.Neo4jRepository;
import org.springframework.data.neo4j.repository.query.Query;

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
        MATCH (changed:CodeMethod {methodName: $methodName})
        MATCH path = (caller:CodeMethod)-[:CALLS*1..5]->(changed)
        RETURN collect({
            id: caller.id,
            className: caller.className,
            methodName: caller.methodName,
            distance: length(path)
        }) AS affectedMethods
        """)
    List<Map<String, Object>> findAffectedMethods(String methodName);

    @Query("""
        MATCH (m:CodeMethod)
        OPTIONAL MATCH (m)-[:CALLS]->(called:CodeMethod)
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
    List<Map<String, Object>> findCallGraph();

    @Query("""
        MATCH (changed:CodeMethod {id: $methodId})
        OPTIONAL MATCH (caller:CodeMethod)-[:CALLS*1..5]->(changed)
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
    List<Map<String, Object>> findAffectedMethodsById(String methodId);
}
