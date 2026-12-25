package com.resume.buildgrapragviewer;

import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/code")
public class CodeAnalysisController {

    private final CodeAnalysisService codeAnalysisService;
    private final CodeReviewService codeReviewService;
    private final GeminiService geminiService;
    private final ChangeImpactService changeImpactService;
    private final CodeMethodRepository codeMethodRepository;

    public CodeAnalysisController(
            CodeAnalysisService codeAnalysisService,
            CodeReviewService codeReviewService,
            GeminiService geminiService,
            ChangeImpactService changeImpactService,
            CodeMethodRepository codeMethodRepository) {

        this.codeAnalysisService = codeAnalysisService;
        this.codeReviewService = codeReviewService;
        this.geminiService = geminiService;
        this.changeImpactService = changeImpactService;
        this.codeMethodRepository = codeMethodRepository;
    }

    @PostMapping("/analyze")
    public String analyzeCode(@RequestBody String sourceCode) {
        return codeAnalysisService.analyzeCode(sourceCode);
    }

    @PostMapping("/review")
    public List<String> reviewCode(@RequestBody String sourceCode) {
        return codeReviewService.reviewCode(sourceCode);
    }

    @PostMapping("/static-review")
    public List<Map<String, Object>> staticReview(@RequestBody String sourceCode) {
        if (sourceCode == null || sourceCode.isBlank()) {
            throw new IllegalArgumentException("Please provide Java source code.");
        }

        ReviewRun reviewRun = codeReviewService.reviewCodeWithRun(sourceCode);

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

    @PostMapping("/ai-review")
    public String aiReview(@RequestBody String sourceCode) {
        return geminiService.reviewWithGemini(sourceCode);
    }

    @PostMapping("/generate-tests")
    public String generateTests(@RequestBody String sourceCode) {
        return geminiService.generateTests(sourceCode);
    }

    @GetMapping("/impact/{methodName}")
    public List<Map<String, Object>> predictImpact(
            @PathVariable String methodName, Principal user) {
        return changeImpactService.predictImpact(methodName, user.getName());
    }

    @GetMapping("/call-graph")
    public List<Map<String, Object>> getCallGraph(Principal user) {
        return codeMethodRepository.findCallGraph(user.getName());
    }

    @GetMapping("/affected")
    public List<Map<String, Object>> getAffectedMethods(
            @RequestParam String methodId, Principal user) {
        return codeMethodRepository.findAffectedMethodsById(methodId, user.getName());
    }

    @PostMapping("/analyze-project")
    public String analyzeProject(@RequestBody Map<String, String> request) {
        String projectPath = request.get("projectPath");

        if (projectPath == null || projectPath.isBlank()) {
            throw new IllegalArgumentException("Project folder path is required.");
        }

        return codeAnalysisService.analyzeProject(projectPath);
    }
}