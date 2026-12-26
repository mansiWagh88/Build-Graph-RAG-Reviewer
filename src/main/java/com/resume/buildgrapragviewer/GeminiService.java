
package com.resume.buildgrapragviewer;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.data.neo4j.core.Neo4jClient;

import com.github.javaparser.ParseProblemException;
import com.github.javaparser.StaticJavaParser;
import com.github.javaparser.ast.body.ClassOrInterfaceDeclaration;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class GeminiService {

    @Value("${gemini.api.key}")
    private String apiKey;

    private final CodeAnalysisService analysisService;
    private final CodeReviewService reviewService;
    private final Neo4jClient neo4jClient;

    public GeminiService(
            CodeAnalysisService analysisService,
            CodeReviewService reviewService,
            Neo4jClient neo4jClient) {

        this.analysisService = analysisService;
        this.reviewService = reviewService;
        this.neo4jClient = neo4jClient;
    }

    // AI-powered code review
    public String reviewWithGemini(String sourceCode) {

        List<String> ids = new ArrayList<>();

        try {
            for (var type : StaticJavaParser.parse(sourceCode)
                    .findAll(ClassOrInterfaceDeclaration.class)) {

                String owner = type.getFullyQualifiedName()
                        .orElse(type.getNameAsString());

                type.getMethods().forEach(method ->
                        ids.add(owner + "#" + method.getSignature().asString())
                );
            }

        } catch (ParseProblemException e) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid Java code: " + e.getMessage()
            );
        }

        if (ids.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "No Java methods found in submitted code"
            );
        }

        analysisService.analyzeCode(sourceCode);

        ReviewRun reviewRun =
                reviewService.reviewCodeWithRun(sourceCode);

        String reviewRunId = reviewRun.getId();

        StringBuilder graphContext = new StringBuilder();

        neo4jClient.query("""
                MATCH (m:CodeMethod)
                WHERE m.id IN [x IN $ids | $owner + '::' + x]
                OPTIONAL MATCH (m)-[:CALLS]->(c:CodeMethod)
                RETURN m.id AS method,
                       collect(DISTINCT c.id) AS calls
                """)
                .bind(ids).to("ids")
                .bind(org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getName()).to("owner")
                .fetch().all()
                .forEach(row -> graphContext.append(row).append('\n'));

        StringBuilder findingContext = new StringBuilder();

        neo4jClient.query("""
                MATCH (r:ReviewRun {id: $runId})
                      -[:HAS_FINDING]->(f:ReviewFinding)
                OPTIONAL MATCH (f)-[:FOUND_IN]->(m:CodeMethod)
                RETURN f.issueType AS issueType,
                       f.description AS description,
                       f.severity AS severity,
                       f.suggestion AS suggestion,
                       f.lineNumber AS lineNumber,
                       f.codeEvidence AS codeEvidence,
                       m.id AS methodId
                """)
                .bind(reviewRunId).to("runId")
                .fetch().all()
                .forEach(row -> findingContext.append(row).append('\n'));

        String prompt = """
                You are an expert Java code reviewer.

                IMPORTANT RULES:
                - Review ONLY the submitted Java source code.
                - The submitted source code is the latest version.
                - Never invent bugs or method calls.
                - Use graph context only as supporting information.
                - Use static findings only from the current ReviewRun.

                Review for:
                1. Bugs and runtime exceptions.
                2. Input validation.
                3. Code smells.
                4. Security issues.
                5. Performance and code quality.
                6. Practical improvements.

                Current ReviewRun ID:
                """ + reviewRunId + """

                Current static findings:
                """ + findingContext + """

                Graph call relationships:
                """ + graphContext + """

                Latest submitted Java source code:
                """ + sourceCode + """

                Base every finding strictly on the submitted source code.
                If an earlier issue has been fixed, explicitly say it is fixed.
                """;

        return callGemini(prompt);
    }

    // Generate Java test cases using Gemini
    public String generateTests(String sourceCode) {

        try {
            StaticJavaParser.parse(sourceCode);

        } catch (ParseProblemException e) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid Java source code: " + e.getMessage()
            );
        }

        String prompt = """
                You are an expert Java software testing engineer.

                Your task is to generate meaningful tests that detect bugs
                in the submitted Java source code.

                Generate one complete Java class named GeneratedTest.

                IMPORTANT: DO NOT blindly accept the current implementation
                as correct. The implementation may contain intentional bugs.

                TESTING RULES:

                1. Use only standard Java. Do not use JUnit or external libraries.

                2. Include:
                   public static void main(String[] args)

                3. Test actual classes and methods from the submitted source.

                4. Determine expected behaviour from:
                   - Method names and their conventional meaning.
                   - Method parameters and return types.
                   - Comments and documentation.
                   - How methods are used by other methods.
                   - The apparent purpose of the class.

                5. VERY IMPORTANT:
                   Expected results must represent the intended behaviour,
                   NOT simply repeat what the current implementation returns.

                6. For example, if a method is named add(int a, int b),
                   its expected result should be a + b.

                   If the submitted implementation contains:
                       return a - b;

                   Do NOT use subtraction as the expected result.
                   Generate a test that detects this incorrect implementation.

                7. Never calculate expected results by copying the existing
                   method implementation.

                8. Include normal cases, boundary cases, zero values,
                   negative values and relevant edge cases.

                9. Test methods that call other methods. Verify that their
                   final results are also correct.

                10. Do not invent classes, methods or fields.

                11. Do not modify the submitted source code.

                12. If the intended behaviour of a method is genuinely
                    ambiguous, do not invent an expected result.
                    Focus on behaviours that can be established confidently.

                TEST RESULT REQUIREMENTS:

                13. Create a helper method similar to:

                    private static void check(
                            String testName,
                            Object expected,
                            Object actual) {

                        if (java.util.Objects.equals(expected, actual)) {
                            System.out.println("TEST PASSED: " + testName);
                        } else {
                            System.out.println("TEST FAILED: " + testName);
                            System.out.println("Expected: " + expected);
                            System.out.println("Actual: " + actual);

                            throw new AssertionError(
                                "Test failed: " + testName
                            );
                        }
                    }

                14. Use this helper for every test.

                15. A failed test MUST cause the Java program to exit
                    with a non-zero exit code by throwing AssertionError.
                    Merely printing TEST FAILED is NOT sufficient.

                16. Print TEST PASSED for every successful test.

                17. Do not catch and suppress AssertionError.

                OUTPUT REQUIREMENTS:

                18. Do not include package declarations.
                19. Do not include Markdown code fences.
                20. Return only valid Java source code.
                21. The class name must be GeneratedTest.
                22. Make sure the generated code can compile together
                    with the submitted Java source.

                SUBMITTED JAVA SOURCE:

                """ + sourceCode + """

                Now generate the complete GeneratedTest class.
                """;

        return callGemini(prompt);
    }

    // AI-powered GitHub Pull Request review
    public String reviewPullRequestDiff(String diff) {

        if (diff == null || diff.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "GitHub Pull Request diff cannot be empty."
            );
        }

        String prompt = """
                You are an expert Java code reviewer.

                Review the following GitHub Pull Request changes.

                Check for:
                1. Bugs and runtime errors.
                2. Security vulnerabilities.
                3. Performance problems.
                4. Input validation issues.
                5. Code quality and maintainability.

                IMPORTANT RULES:
                - Review only the supplied changes.
                - Do not invent issues.
                - Explain each finding clearly.
                - Mention severity: HIGH, MEDIUM or LOW.
                - Suggest practical fixes.
                - If no issues are found, say so clearly.

                GitHub Pull Request changes:
                """ + diff;

        return callGemini(prompt);
    }

    // Shared Gemini API request
    private String callGemini(String prompt) {

        String url =
                "https://generativelanguage.googleapis.com/v1beta/models/"
                        + "gemini-3.5-flash-lite:generateContent";

        Map<String, Object> requestBody = Map.of(
                "contents", List.of(
                        Map.of(
                                "parts",
                                List.of(Map.of("text", prompt))
                        )
                )
        );

        var factory = new SimpleClientHttpRequestFactory();

        factory.setConnectTimeout(Duration.ofSeconds(10));
        factory.setReadTimeout(Duration.ofSeconds(60));

        RestClient restClient = RestClient.builder()
                .requestFactory(factory)
                .build();

        Map response;

        try {
            response = restClient.post()
                    .uri(url)
                    .header("x-goog-api-key", apiKey)
                    .body(requestBody)
                    .retrieve()
                    .body(Map.class);

        } catch (RestClientException e) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Gemini request failed: " + e.getMessage()
            );
        }

        try {
            Map candidate =
                    (Map) ((List) response.get("candidates")).get(0);

            Map content = (Map) candidate.get("content");

            Map part =
                    (Map) ((List) content.get("parts")).get(0);

            return part.get("text").toString();

        } catch (Exception e) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Invalid response received from Gemini"
            );
        }
    }
}
