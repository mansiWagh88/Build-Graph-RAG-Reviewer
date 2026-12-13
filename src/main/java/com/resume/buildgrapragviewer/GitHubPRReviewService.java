
package com.resume.buildgrapragviewer;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class GitHubPRReviewService {

    private final GeminiService geminiService;
    private final String githubToken;
    private final RestClient restClient;

    public GitHubPRReviewService(
            GeminiService geminiService,
            @Value("${github.token}") String githubToken) {

        this.geminiService = geminiService;
        this.githubToken = githubToken;

        this.restClient = RestClient.builder()
                .baseUrl("https://api.github.com")
                .defaultHeader(
                        HttpHeaders.ACCEPT,
                        "application/vnd.github+json"
                )
                .defaultHeader(
                        HttpHeaders.AUTHORIZATION,
                        "Bearer " + githubToken
                )
                .defaultHeader(
                        "X-GitHub-Api-Version",
                        "2022-11-28"
                )
                .build();
    }

    public String reviewPullRequest(
            String owner,
            String repository,
            int pullNumber) {

        if (owner == null || owner.isBlank()
                || repository == null || repository.isBlank()
                || pullNumber <= 0) {

            throw new IllegalArgumentException(
                    "Valid owner, repository and pull number are required."
            );
        }

        try {

            // Step 1: Fetch changed files from GitHub PR
            List<Map<String, Object>> changedFiles =
                    restClient.get()
                            .uri(
                                    "/repos/{owner}/{repository}/pulls/{number}/files",
                                    owner,
                                    repository,
                                    pullNumber
                            )
                            .retrieve()
                            .body(
                                    new ParameterizedTypeReference<
                                            List<Map<String, Object>>>() {
                                    }
                            );

            if (changedFiles == null || changedFiles.isEmpty()) {
                return "No changed files found in this pull request.";
            }

            // Step 2: Collect file names and code changes
            StringBuilder diffBuilder = new StringBuilder();

            for (Map<String, Object> file : changedFiles) {

                String filename = String.valueOf(file.get("filename"));
                String status = String.valueOf(file.get("status"));
                Object patchObject = file.get("patch");

                diffBuilder.append("\n\n================================\n");
                diffBuilder.append("File: ").append(filename).append("\n");
                diffBuilder.append("Status: ").append(status).append("\n");
                diffBuilder.append("================================\n");

                if (patchObject != null) {
                    diffBuilder.append(patchObject);
                } else {
                    diffBuilder.append(
                            "Patch unavailable for this file."
                    );
                }
            }

            String diff = diffBuilder.toString();

            // Step 3: Send changes to Gemini for review
            String review =
                    geminiService.reviewPullRequestDiff(diff);

            if (review == null || review.isBlank()) {
                throw new IllegalStateException(
                        "Gemini returned an empty review."
                );
            }

            // Step 4: Prepare GitHub review comment
            Map<String, Object> reviewRequest = new HashMap<>();
            reviewRequest.put("body", review);
            reviewRequest.put("event", "COMMENT");

            // Step 5: Publish review on GitHub PR
            restClient.post()
                    .uri(
                            "/repos/{owner}/{repository}/pulls/{number}/reviews",
                            owner,
                            repository,
                            pullNumber
                    )
                    .body(reviewRequest)
                    .retrieve()
                    .toBodilessEntity();

            return "GitHub pull request review completed successfully! "
                    + "Gemini analyzed the changed files and posted the review.";

        } catch (RestClientResponseException exception) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "GitHub API error: " + exception.getResponseBodyAsString(),
                    exception
            );

        } catch (Exception exception) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "GitHub PR review failed: " + exception.getMessage(),
                    exception
            );
        }
    }
}
