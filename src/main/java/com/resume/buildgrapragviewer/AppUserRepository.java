package com.resume.buildgrapragviewer;

import org.springframework.data.neo4j.repository.Neo4jRepository;

public interface AppUserRepository extends Neo4jRepository<AppUser, String> {
}