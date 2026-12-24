
package com.resume.buildgrapragviewer;

import org.neo4j.driver.Driver;
import org.neo4j.driver.Session;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

//@Configuration
public class Neo4jConnectionTest {

    @Bean
    CommandLineRunner testNeo4j(Driver driver) {
        return args -> {
            try (Session session = driver.session()) {

                String result = session.run(
                        "RETURN 'Neo4j Connected from Java!' AS message"
                ).single().get("message").asString();

                System.out.println(result);
            }
        };
    }
}
