
package com.resume.buildgrapragviewer;

import com.github.javaparser.StaticJavaParser;
import com.github.javaparser.ast.CompilationUnit;
import com.github.javaparser.ast.body.MethodDeclaration;
import com.github.javaparser.ast.body.ClassOrInterfaceDeclaration;
import com.github.javaparser.ast.body.VariableDeclarator;
import com.github.javaparser.ast.expr.BinaryExpr;
import com.github.javaparser.ast.expr.MethodCallExpr;
import com.github.javaparser.ast.expr.StringLiteralExpr;
import com.github.javaparser.ast.expr.ObjectCreationExpr;
import com.github.javaparser.ast.stmt.CatchClause;
import com.github.javaparser.ast.stmt.IfStmt;
import com.github.javaparser.ast.stmt.TryStmt;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class CodeReviewService {

    private final ReviewFindingRepository reviewFindingRepository;
    private final CodeMethodRepository codeMethodRepository;
    private final ReviewRunRepository reviewRunRepository;

    public CodeReviewService(
            ReviewFindingRepository reviewFindingRepository,
            CodeMethodRepository codeMethodRepository,
            ReviewRunRepository reviewRunRepository) {

        this.reviewFindingRepository = reviewFindingRepository;
        this.codeMethodRepository = codeMethodRepository;
        this.reviewRunRepository = reviewRunRepository;
    }

    public List<String> reviewCode(String sourceCode) {

        ReviewRun reviewRun = reviewCodeWithRun(sourceCode);

        List<String> results = new ArrayList<>();

        if (reviewRun.getFindings().isEmpty()) {
            results.add("No basic code quality issues detected.");
        } else {
            results.add(
                    reviewRun.getFindings().size() + " finding(s) detected."
            );
        }

        results.add("Review Run ID: " + reviewRun.getId());

        return results;
    }

    public ReviewRun reviewCodeWithRun(String sourceCode) {

        List<ReviewFinding> allFindings = new ArrayList<>();

        ReviewRun reviewRun = new ReviewRun(
                UUID.randomUUID().toString()
        );

        CompilationUnit compilationUnit =
                StaticJavaParser.parse(sourceCode);

        for (MethodDeclaration method :
                compilationUnit.findAll(MethodDeclaration.class)) {

            String methodName = method.getNameAsString();
            List<ReviewFinding> findings = new ArrayList<>();

            // Rule 1: Avoid System.out.println
            method.findAll(MethodCallExpr.class)
                    .stream()
                    .filter(call ->
                            call.getNameAsString().equals("println")
                                    && call.getScope().isPresent()
                                    && call.getScope().get().toString()
                                    .equals("System.out"))
                    .forEach(call -> {

                        int line = call.getBegin()
                                .map(position -> position.line)
                                .orElse(0);

                        findings.add(createFinding(
                                "Code Smell",
                                "Avoid System.out.println in production code.",
                                "LOW",
                                "Use a logging framework such as SLF4J.",
                                line,
                                call.toString()
                        ));
                    });

            // Rule 2: Avoid catching generic Exception
            method.findAll(CatchClause.class)
                    .stream()
                    .filter(catchClause ->
                            catchClause.getParameter()
                                    .getTypeAsString()
                                    .equals("Exception"))
                    .forEach(catchClause -> {

                        int line = catchClause.getBegin()
                                .map(position -> position.line)
                                .orElse(0);

                        findings.add(createFinding(
                                "Potential Issue",
                                "Generic Exception is being caught.",
                                "MEDIUM",
                                "Catch specific exceptions instead.",
                                line,
                                catchClause.toString()
                        ));
                    });

            // Rule 3: Detect TODO comments
            method.getAllContainedComments()
                    .stream()
                    .filter(comment ->
                            comment.getContent().contains("TODO"))
                    .forEach(comment -> {

                        int line = comment.getBegin()
                                .map(position -> position.line)
                                .orElse(0);

                        findings.add(createFinding(
                                "Code Quality",
                                "Unfinished TODO comment found.",
                                "LOW",
                                "Complete the pending task.",
                                line,
                                comment.toString()
                        ));
                    });

            // Rule 4: Detect possible division truncation
            method.findAll(BinaryExpr.class)
                    .stream()
                    .filter(expression ->
                            expression.getOperator()
                                    == BinaryExpr.Operator.DIVIDE)
                    .forEach(expression -> {

                        int line = expression.getBegin()
                                .map(position -> position.line)
                                .orElse(0);

                        findings.add(createFinding(
                                "Potential Issue",
                                "Division may truncate fractional results if both operands are integers.",
                                "LOW",
                                "Use double arithmetic when fractional results are required.",
                                line,
                                expression.toString()
                        ));
                    });

            // Rule 5: Detect suspicious subtraction in add method
            if (methodName.equalsIgnoreCase("add")) {

                method.findAll(BinaryExpr.class)
                        .stream()
                        .filter(expression ->
                                expression.getOperator()
                                        == BinaryExpr.Operator.MINUS)
                        .forEach(expression -> {

                            int line = expression.getBegin()
                                    .map(position -> position.line)
                                    .orElse(0);

                            findings.add(createFinding(
                                    "Incorrect Logic",
                                    "The add method uses subtraction instead of addition.",
                                    "HIGH",
                                    "Replace subtraction with addition if this method is intended to add values.",
                                    line,
                                    expression.toString()
                            ));
                        });
            }

            // Rule 6: Detect division without a zero check
            if (method.findAll(BinaryExpr.class).stream()
                    .anyMatch(expression ->
                            expression.getOperator()
                                    == BinaryExpr.Operator.DIVIDE)) {

                boolean zeroCheckExists = method.findAll(IfStmt.class)
                        .stream()
                        .anyMatch(ifStmt ->
                                ifStmt.getCondition().toString()
                                        .matches(".*\\b[\\w.]+\\s*==\\s*0.*"));

                if (!zeroCheckExists) {

                    BinaryExpr division = method.findAll(BinaryExpr.class)
                            .stream()
                            .filter(expression ->
                                    expression.getOperator()
                                            == BinaryExpr.Operator.DIVIDE)
                            .findFirst()
                            .orElseThrow();

                    int line = division.getBegin()
                            .map(position -> position.line)
                            .orElse(0);

                    findings.add(createFinding(
                            "Potential Runtime Exception",
                            "Division is performed without an apparent zero-divisor check.",
                            "HIGH",
                            "Validate the divisor before performing division.",
                            line,
                            division.toString()
                    ));
                }
            }

            // Rule 7: Detect empty catch blocks
            method.findAll(CatchClause.class)
                    .stream()
                    .filter(catchClause ->
                            catchClause.getBody().isEmpty())
                    .forEach(catchClause -> {

                        int line = catchClause.getBegin()
                                .map(position -> position.line)
                                .orElse(0);

                        findings.add(createFinding(
                                "Code Smell",
                                "Empty catch block silently ignores an exception.",
                                "HIGH",
                                "Handle the exception or log it appropriately.",
                                line,
                                catchClause.toString()
                        ));
                    });

            // Rule 8: Detect hardcoded credentials
            method.findAll(VariableDeclarator.class)
                    .stream()
                    .filter(variable -> {
                        String name = variable.getNameAsString()
                                .toLowerCase();

                        return name.contains("password")
                                || name.contains("secret")
                                || name.contains("apikey")
                                || name.contains("api_key")
                                || name.contains("token");
                    })
                    .filter(variable ->
                            variable.getInitializer().isPresent()
                                    && variable.getInitializer().get()
                                    instanceof StringLiteralExpr)
                    .forEach(variable -> {

                        int line = variable.getBegin()
                                .map(position -> position.line)
                                .orElse(0);

                        findings.add(createFinding(
                                "Security Issue",
                                "Possible hardcoded credential found in source code.",
                                "HIGH",
                                "Store credentials in environment variables or a secure secrets manager.",
                                line,
                                variable.toString()
                        ));
                    });

            // Rule 9: Detect empty if blocks
            method.findAll(IfStmt.class)
                    .stream()
                    .filter(ifStmt ->
                            ifStmt.getThenStmt().isBlockStmt()
                                    && ifStmt.getThenStmt()
                                    .asBlockStmt().isEmpty())
                    .forEach(ifStmt -> {

                        int line = ifStmt.getBegin()
                                .map(position -> position.line)
                                .orElse(0);

                        findings.add(createFinding(
                                "Code Smell",
                                "Empty if block found.",
                                "MEDIUM",
                                "Add the required logic or remove the unnecessary condition.",
                                line,
                                ifStmt.toString()
                        ));
                    });

            // Rule 10: Detect resources not declared in try-with-resources
            method.findAll(ObjectCreationExpr.class)
                    .stream()
                    .filter(objectCreation -> {
                        String type = objectCreation.getType()
                                .getNameAsString();

                        return type.equals("FileInputStream")
                                || type.equals("FileOutputStream")
                                || type.equals("BufferedReader")
                                || type.equals("BufferedWriter")
                                || type.equals("Scanner");
                    })
                    .filter(objectCreation ->
                            objectCreation.findAncestor(TryStmt.class)
                                    .map(tryStmt ->
                                            tryStmt.getResources().isEmpty())
                                    .orElse(true))
                    .forEach(objectCreation -> {

                        int line = objectCreation.getBegin()
                                .map(position -> position.line)
                                .orElse(0);

                        findings.add(createFinding(
                                "Potential Resource Leak",
                                "Resource may not be managed using try-with-resources.",
                                "MEDIUM",
                                "Use try-with-resources or ensure the resource is closed.",
                                line,
                                objectCreation.toString()
                        ));
                    });

            if (!findings.isEmpty()) {

                String owner = method.findAncestor(
                                ClassOrInterfaceDeclaration.class)
                        .flatMap(c -> c.getFullyQualifiedName())
                        .orElse(
                                method.findAncestor(
                                                ClassOrInterfaceDeclaration.class)
                                        .map(c -> c.getNameAsString())
                                        .orElse("Unknown")
                        );

                String methodId = owner
                        + "#" + method.getSignature().asString();

                codeMethodRepository.findById(methodId)
                        .ifPresentOrElse(
                                codeMethod -> {

                                    for (ReviewFinding finding : findings) {
                                        finding.setCodeMethod(codeMethod);

                                        ReviewFinding savedFinding =
                                                reviewFindingRepository.save(finding);

                                        allFindings.add(savedFinding);
                                    }
                                },
                                () -> {

                                    for (ReviewFinding finding : findings) {
                                        allFindings.add(
                                                reviewFindingRepository.save(finding)
                                        );
                                    }
                                }
                        );
            }
        }

        reviewRun.setFindings(allFindings);

        return reviewRunRepository.save(reviewRun);
    }

    private ReviewFinding createFinding(
            String issueType,
            String description,
            String severity,
            String suggestion,
            int lineNumber,
            String codeEvidence) {

        return new ReviewFinding(
                UUID.randomUUID().toString(),
                issueType,
                description,
                severity,
                suggestion,
                lineNumber,
                codeEvidence
        );
    }
}
