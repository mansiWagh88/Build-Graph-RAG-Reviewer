
package com.resume.buildgrapragviewer;

import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.LinkedHashMap;

@CrossOrigin(origins = "https://build-graph-rag-reviewer.vercel.app")
@RestController
@RequestMapping("/api/code")
public class CodeAnalysisController {

    private final CodeAnalysisService codeAnalysisService;
    private final CodeReviewService codeReviewService;
    private final GeminiService geminiService;
    private final ChangeImpactService changeImpactService;
    private final CodeMethodRepository codeMethodRepository;
    private final GeneratedTestService generatedTestService;
    private final GitHubPRReviewService gitHubPRReviewService;

    public CodeAnalysisController(
            CodeAnalysisService codeAnalysisService,
            CodeReviewService codeReviewService,
            GeminiService geminiService,
            ChangeImpactService changeImpactService,
            CodeMethodRepository codeMethodRepository,
            GeneratedTestService generatedTestService,
            GitHubPRReviewService gitHubPRReviewService) {

        this.codeAnalysisService = codeAnalysisService;
        this.codeReviewService = codeReviewService;
        this.geminiService = geminiService;
        this.changeImpactService = changeImpactService;
        this.codeMethodRepository = codeMethodRepository;
        this.generatedTestService = generatedTestService;
        this.gitHubPRReviewService = gitHubPRReviewService;
    }

    // Java code analysis
    @PostMapping("/analyze")
    public String analyzeCode(@RequestBody String sourceCode) {
        return codeAnalysisService.analyzeCode(sourceCode);
    }

    // Existing static review endpoint
    @PostMapping("/review")
    public List<String> reviewCode(@RequestBody String sourceCode) {
        return codeReviewService.reviewCode(sourceCode);
    }

    // Structured static review with severity and evidence
    @PostMapping("/static-review")
    public List<Map<String, Object>> staticReview(
            @RequestBody String sourceCode) {

        if (sourceCode == null || sourceCode.isBlank()) {
            throw new IllegalArgumentException(
                    "Please provide Java source code."
            );
        }

        ReviewRun reviewRun =
                codeReviewService.reviewCodeWithRun(sourceCode);

        if (reviewRun.getFindings() == null) {
            return List.of();
        }

        return reviewRun.getFindings().stream().map(finding -> {
            Map<String, Object> result = new LinkedHashMap<>();

            result.put("id", finding.getId());
            result.put("issueType", finding.getIssueType());
            result.put("description", finding.getDescription());
            result.put("severity", finding.getSeverity());
            result.put("suggestion", finding.getSuggestion());
            result.put("lineNumber", finding.getLineNumber());
            result.put("codeEvidence", finding.getCodeEvidence());

            return result;
        }).toList();
    }

    // Gemini AI code review
    @PostMapping("/ai-review")
    public String aiReview(@RequestBody String sourceCode) {
        return geminiService.reviewWithGemini(sourceCode);
    }

    // Generate tests
    @PostMapping("/generate-tests")
    public String generateTests(@RequestBody String sourceCode) {
        return geminiService.generateTests(sourceCode);
    }

    // Verify generated tests
    @PostMapping("/verify-test")
    public String verifyGeneratedTest(
            @RequestBody Map<String, String> request) {

        String sourceCode = request.get("sourceCode");
        String testCode = request.get("testCode");

        if (sourceCode == null || sourceCode.isBlank()
                || testCode == null || testCode.isBlank()) {

            throw new IllegalArgumentException(
                    "Source code and test code are required."
            );
        }

        return generatedTestService.verifyGeneratedTest(
                sourceCode,
                testCode
        );
    }

    // Change impact analysis
    @GetMapping("/impact/{methodName}")
    public List<Map<String, Object>> predictImpact(
            @PathVariable String methodName) {

        return changeImpactService.predictImpact(methodName);
    }

    // Get call graph
    @GetMapping("/call-graph")
    public List<Map<String, Object>> getCallGraph() {
        return codeMethodRepository.findCallGraph();
    }

    // Get affected methods
    @GetMapping("/affected")
    public List<Map<String, Object>> getAffectedMethods(
            @RequestParam String methodId) {

        return codeMethodRepository.findAffectedMethodsById(methodId);
    }

    // GitHub pull request review
    @PostMapping("/github-pr-review")
    public String reviewGitHubPullRequest(
            @RequestBody Map<String, Object> request) {

        String owner = (String) request.get("owner");
        String repository = (String) request.get("repository");
        Object number = request.get("pullNumber");

        if (owner == null || repository == null || number == null) {
            throw new IllegalArgumentException(
                    "Owner, repository and pull number are required."
            );
        }

        int pullNumber = Integer.parseInt(number.toString());

        return gitHubPRReviewService.reviewPullRequest(
                owner,
                repository,
                pullNumber
        );
    }
    // Analyze an entire Java project
    @PostMapping("/analyze-project")
    public String analyzeProject(
            @RequestBody Map<String, String> request) {

        String projectPath = request.get("projectPath");

        if (projectPath == null || projectPath.isBlank()) {
            throw new IllegalArgumentException(
                    "Project folder path is required."
            );
        }

        return codeAnalysisService.analyzeProject(projectPath);
    }
}
