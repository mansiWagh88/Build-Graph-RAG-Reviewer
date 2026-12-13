
package com.resume.buildgrapragviewer;

import com.github.javaparser.JavaParser;
import com.github.javaparser.ParserConfiguration;
import com.github.javaparser.ParseResult;
import com.github.javaparser.ast.CompilationUnit;
import com.github.javaparser.ast.body.MethodDeclaration;
import com.github.javaparser.ast.body.TypeDeclaration;
import com.github.javaparser.ast.expr.MethodCallExpr;
import com.github.javaparser.symbolsolver.JavaSymbolSolver;
import com.github.javaparser.symbolsolver.resolution.typesolvers.CombinedTypeSolver;
import com.github.javaparser.symbolsolver.resolution.typesolvers.JavaParserTypeSolver;
import com.github.javaparser.symbolsolver.resolution.typesolvers.ReflectionTypeSolver;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.IdentityHashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;

@Service
public class CodeAnalysisService {

    private final CodeFileRepository codeFileRepository;

    public CodeAnalysisService(CodeFileRepository codeFileRepository) {
        this.codeFileRepository = codeFileRepository;
    }

    // Existing single-file analysis
    public String analyzeCode(String sourceCode) {

        if (sourceCode == null || sourceCode.isBlank()) {
            throw new IllegalArgumentException(
                    "Java source code cannot be empty."
            );
        }

        Path temporaryDirectory = null;

        try {
            temporaryDirectory = Files.createTempDirectory(
                    "graph-rag-source-"
            );

            JavaParser parser = new JavaParser();
            ParseResult<CompilationUnit> result = parser.parse(sourceCode);

            CompilationUnit unit = result.getResult().orElseThrow(
                    () -> new IllegalArgumentException(
                            "Unable to parse submitted Java code."
                    )
            );

            String packageName = unit.getPackageDeclaration()
                    .map(p -> p.getNameAsString())
                    .orElse("");

            TypeDeclaration<?> primaryType = unit.getTypes()
                    .stream()
                    .findFirst()
                    .orElseThrow(() -> new IllegalArgumentException(
                            "No Java class found."
                    ));

            Path sourceRoot = temporaryDirectory;

            if (!packageName.isEmpty()) {
                sourceRoot = temporaryDirectory.resolve(
                        packageName.replace(".", "/")
                );
            }

            Files.createDirectories(sourceRoot);

            Path sourceFile = sourceRoot.resolve(
                    primaryType.getNameAsString() + ".java"
            );

            Files.writeString(sourceFile, sourceCode);

            return analyzeProjectFiles(
                    temporaryDirectory,
                    List.of(sourceFile),
                    List.of(temporaryDirectory)
            );

        } catch (IOException exception) {
            throw new IllegalStateException(
                    "Unable to prepare Java source for analysis.",
                    exception
            );
        } finally {
            deleteTemporaryDirectory(temporaryDirectory);
        }
    }

    // New: analyze an entire Java project folder
    public String analyzeProject(String projectPath) {

        if (projectPath == null || projectPath.isBlank()) {
            throw new IllegalArgumentException(
                    "Please provide a Java project folder path."
            );
        }

        Path projectRoot = Path.of(projectPath)
                .toAbsolutePath()
                .normalize();

        if (!Files.exists(projectRoot)
                || !Files.isDirectory(projectRoot)) {
            throw new IllegalArgumentException(
                    "The provided project folder does not exist."
            );
        }

        try {
            List<Path> javaFiles;

            try (Stream<Path> paths = Files.walk(projectRoot)) {
                javaFiles = paths
                        .filter(Files::isRegularFile)
                        .filter(path -> path.toString().endsWith(".java"))
                        .filter(path -> !isExcluded(path, projectRoot))
                        .sorted()
                        .toList();
            }

            if (javaFiles.isEmpty()) {
                throw new IllegalArgumentException(
                        "No Java files were found in this project."
                );
            }

            Set<Path> sourceRoots = new LinkedHashSet<>();

            for (Path file : javaFiles) {
                Path parent = file.getParent();

                while (parent != null && parent.startsWith(projectRoot)) {
                    if (parent.getFileName() != null
                            && parent.getFileName().toString()
                            .equals("java")) {
                        sourceRoots.add(parent);
                        break;
                    }
                    parent = parent.getParent();
                }
            }

            if (sourceRoots.isEmpty()) {
                sourceRoots.add(projectRoot);
            }

            return analyzeProjectFiles(
                    projectRoot,
                    javaFiles,
                    new ArrayList<>(sourceRoots)
            );

        } catch (IOException exception) {
            throw new IllegalStateException(
                    "Unable to scan the Java project folder.",
                    exception
            );
        }
    }

    private boolean isExcluded(Path file, Path root) {

        Path relative = root.relativize(file);

        for (Path part : relative) {
            String name = part.toString();

            if (name.equals(".git")
                    || name.equals(".gradle")
                    || name.equals("target")
                    || name.equals("build")
                    || name.equals("out")
                    || name.equals("node_modules")) {
                return true;
            }
        }

        return false;
    }

    // Parse files, create method nodes and resolve calls
    private String analyzeProjectFiles(
            Path projectRoot,
            List<Path> javaFiles,
            List<Path> sourceRoots) throws IOException {

        CombinedTypeSolver typeSolver = new CombinedTypeSolver();

        for (Path sourceRoot : sourceRoots) {
            typeSolver.add(new JavaParserTypeSolver(sourceRoot));
        }

        typeSolver.add(new ReflectionTypeSolver());

        ParserConfiguration configuration = new ParserConfiguration();
        configuration.setSymbolResolver(
                new JavaSymbolSolver(typeSolver)
        );

        JavaParser parser = new JavaParser(configuration);

        Map<String, CodeMethod> resolvedMethodMap =
                new LinkedHashMap<>();

        Map<MethodDeclaration, CodeMethod> declarationMap =
                new IdentityHashMap<>();

        List<CodeFile> codeFiles = new ArrayList<>();

        String projectId = projectRoot.toAbsolutePath()
                .normalize()
                .toString()
                .replace("\\", "/");

        int parsedFiles = 0;
        int parsedMethods = 0;
        int resolvedCalls = 0;

        // First pass: parse every file and create method nodes
        for (Path file : javaFiles) {

            ParseResult<CompilationUnit> result = parser.parse(file);

            if (result.getResult().isEmpty()) {
                System.out.println(
                        "Skipped file with parsing errors: " + file
                );
                continue;
            }

            CompilationUnit unit = result.getResult().get();

            String relativePath = projectRoot.relativize(file)
                    .toString()
                    .replace("\\", "/");

            String fileId = projectId + "::" + relativePath;

            List<CodeMethod> methods = new ArrayList<>();

            for (MethodDeclaration method :
                    unit.findAll(MethodDeclaration.class)) {

                TypeDeclaration<?> parentType = method
                        .findAncestor(TypeDeclaration.class)
                        .orElse(null);

                if (parentType == null) {
                    continue;
                }

                String className = parentType.getNameAsString();

                String fullyQualifiedName =
                        parentType.getFullyQualifiedName()
                                .orElse(className);

                String methodId = projectId
                        + "::"
                        + fullyQualifiedName
                        + "#"
                        + method.getSignature().asString();

                CodeMethod codeMethod = new CodeMethod(
                        methodId,
                        method.getNameAsString(),
                        method.getTypeAsString(),
                        className
                );

                methods.add(codeMethod);
                declarationMap.put(method, codeMethod);
                parsedMethods++;

                try {
                    String exactSignature = method.resolve()
                            .getQualifiedSignature();

                    resolvedMethodMap.put(
                            exactSignature,
                            codeMethod
                    );

                } catch (RuntimeException exception) {
                    System.out.println(
                            "Could not resolve declaration: " + methodId
                    );
                }
            }

            CodeFile codeFile = new CodeFile(
                    fileId,
                    file.getFileName().toString(),
                    relativePath
            );

            codeFile.setMethods(methods);
            codeFiles.add(codeFile);
            parsedFiles++;
        }

        // Second pass: resolve calls across all parsed files
        for (Map.Entry<MethodDeclaration, CodeMethod> entry :
                declarationMap.entrySet()) {

            MethodDeclaration declaration = entry.getKey();
            CodeMethod caller = entry.getValue();

            Set<CodeMethod> calledMethods = new LinkedHashSet<>();

            for (MethodCallExpr call :
                    declaration.findAll(MethodCallExpr.class)) {

                if (call.findAncestor(MethodDeclaration.class)
                        .orElse(null) != declaration) {
                    continue;
                }

                try {
                    String exactSignature = call.resolve()
                            .getQualifiedSignature();

                    CodeMethod calledMethod =
                            resolvedMethodMap.get(exactSignature);

                    if (calledMethod != null) {
                        calledMethods.add(calledMethod);
                        resolvedCalls++;
                    }

                } catch (RuntimeException exception) {
                    System.out.println(
                            "Unresolved method call: "
                                    + call.getNameAsString()
                    );
                }
            }

            caller.setCalledMethods(
                    new ArrayList<>(calledMethods)
            );
        }

        // Save all parsed files and their methods to Neo4j
        for (CodeFile codeFile : codeFiles) {
            codeFileRepository.save(codeFile);
        }

        return "Java project analysis completed successfully. "
                + "Files parsed: " + parsedFiles
                + ". Methods found: " + parsedMethods
                + ". Resolved method calls: " + resolvedCalls
                + ". Project data saved in Neo4j.";
    }

    private void deleteTemporaryDirectory(Path directory) {

        if (directory == null || !Files.exists(directory)) {
            return;
        }

        try (Stream<Path> paths = Files.walk(directory)) {
            paths.sorted(Comparator.reverseOrder())
                    .forEach(path -> {
                        try {
                            Files.deleteIfExists(path);
                        } catch (IOException exception) {
                            System.err.println(
                                    "Could not delete: " + path
                            );
                        }
                    });
        } catch (IOException exception) {
            System.err.println(
                    "Could not clean temporary source directory."
            );
        }
    }
}
