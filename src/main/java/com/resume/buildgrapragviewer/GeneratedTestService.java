
package com.resume.buildgrapragviewer;

import com.github.javaparser.StaticJavaParser;
import com.github.javaparser.ast.CompilationUnit;
import com.github.javaparser.ast.body.TypeDeclaration;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.TimeUnit;

@Service
public class GeneratedTestService {

    public String verifyGeneratedTest(String sourceCode, String testCode) {

        Path tempDirectory = null;

        try {
            if (sourceCode == null || sourceCode.isBlank()) {
                return "ERROR: Java source code is empty.";
            }

            if (testCode == null || testCode.isBlank()) {
                return "ERROR: Generated test code is empty.";
            }

            if (!testCode.contains("class GeneratedTest")
                    || !testCode.contains("static void main")) {
                return "INVALID TEST CODE: GeneratedTest must contain a main method.";
            }

            // Parse original Java source
            CompilationUnit sourceUnit =
                    StaticJavaParser.parse(sourceCode);

            String packageName = sourceUnit
                    .getPackageDeclaration()
                    .map(p -> p.getNameAsString())
                    .orElse("");

            // Find the main top-level class
            TypeDeclaration<?> primaryType = sourceUnit.getTypes()
                    .stream()
                    .filter(TypeDeclaration::isPublic)
                    .findFirst()
                    .orElseGet(() -> sourceUnit.getType(0));

            String className = primaryType.getNameAsString();

            // Parse generated test
            CompilationUnit testUnit =
                    StaticJavaParser.parse(testCode);

            // Put generated test in the same package
            // This allows it to access package-private classes.
            if (!packageName.isEmpty()) {
                testUnit.setPackageDeclaration(packageName);
            }

            String correctedTestCode = testUnit.toString();

            // Create temporary directory
            tempDirectory =
                    Files.createTempDirectory("generated-tests-");

            Path packageDirectory = tempDirectory;

            if (!packageName.isEmpty()) {
                packageDirectory = tempDirectory.resolve(
                        packageName.replace(".", "/")
                );

                Files.createDirectories(packageDirectory);
            }

            // Use the actual Java class name as the filename
            Path sourceFile =
                    packageDirectory.resolve(className + ".java");

            Path testFile =
                    packageDirectory.resolve("GeneratedTest.java");

            Path classesDirectory =
                    tempDirectory.resolve("classes");

            Files.createDirectories(classesDirectory);

            Files.writeString(
                    sourceFile,
                    sourceCode,
                    StandardCharsets.UTF_8
            );

            Files.writeString(
                    testFile,
                    correctedTestCode,
                    StandardCharsets.UTF_8
            );

            // Compile both files together
            String compileResult = runCommand(
                    tempDirectory,
                    "javac",
                    "-d",
                    classesDirectory.toString(),
                    sourceFile.toString(),
                    testFile.toString()
            );

            if (!compileResult.startsWith("SUCCESS")) {
                return "TEST COMPILATION FAILED\n\n" + compileResult;
            }

            // Build fully qualified test class name
            String testClassName = packageName.isEmpty()
                    ? "GeneratedTest"
                    : packageName + ".GeneratedTest";

            // Execute generated test
            String testResult = runCommand(
                    tempDirectory,
                    "java",
                    "-cp",
                    classesDirectory.toString(),
                    testClassName
            );

            if (!testResult.startsWith("SUCCESS")) {
                return "TEST EXECUTION FAILED\n\n" + testResult;
            }

            return "TEST EXECUTION COMPLETED\n\n"
                    + "Compilation successful.\n"
                    + "Generated tests executed.\n\n"
                    + testResult;

        } catch (Exception e) {
            return "TEST VERIFICATION ERROR: " + e.getMessage();

        } finally {
            if (tempDirectory != null) {
                deleteDirectory(tempDirectory);
            }
        }
    }

    private String runCommand(
            Path directory,
            String... command)
            throws IOException, InterruptedException {

        ProcessBuilder builder = new ProcessBuilder(command);

        builder.directory(directory.toFile());
        builder.redirectErrorStream(true);

        Process process = builder.start();

        boolean completed = process.waitFor(
                30,
                TimeUnit.SECONDS
        );

        if (!completed) {
            process.destroyForcibly();
            process.waitFor();

            return "FAILED: Process timed out.";
        }

        String output = new String(
                process.getInputStream().readAllBytes(),
                StandardCharsets.UTF_8
        );

        if (process.exitValue() == 0) {
            return "SUCCESS\n" + output;
        }

        return "FAILED\n" + output;
    }

    private void deleteDirectory(Path directory) {

        try (var paths = Files.walk(directory)) {

            paths.sorted((a, b) -> b.compareTo(a))
                    .forEach(path -> {
                        try {
                            Files.deleteIfExists(path);
                        } catch (IOException ignored) {
                            // Ignore cleanup errors
                        }
                    });

        } catch (IOException ignored) {
            // Ignore cleanup errors
        }
    }
}
