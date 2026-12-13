
package com.resume.buildgrapragviewer;

import org.springframework.data.neo4j.core.schema.Id;
import org.springframework.data.neo4j.core.schema.Node;
import org.springframework.data.neo4j.core.schema.Property;
import org.springframework.data.neo4j.core.schema.Relationship;

@Node("ReviewFinding")
public class ReviewFinding {

    @Id
    private String id;

    @Property("issueType")
    private String issueType;

    @Property("description")
    private String description;

    @Property("severity")
    private String severity;

    @Property("suggestion")
    private String suggestion;

    @Property("lineNumber")
    private int lineNumber;

    @Property("codeEvidence")
    private String codeEvidence;

    @Relationship(
            type = "FOUND_IN",
            direction = Relationship.Direction.OUTGOING
    )
    private CodeMethod codeMethod;

    public ReviewFinding() {
    }

    public ReviewFinding(
            String id,
            String issueType,
            String description,
            String severity,
            String suggestion) {

        this.id = id;
        this.issueType = issueType;
        this.description = description;
        this.severity = severity;
        this.suggestion = suggestion;
    }

    public ReviewFinding(
            String id,
            String issueType,
            String description,
            String severity,
            String suggestion,
            int lineNumber,
            String codeEvidence) {

        this.id = id;
        this.issueType = issueType;
        this.description = description;
        this.severity = severity;
        this.suggestion = suggestion;
        this.lineNumber = lineNumber;
        this.codeEvidence = codeEvidence;
    }

    public String getId() {
        return id;
    }

    public String getIssueType() {
        return issueType;
    }

    public String getDescription() {
        return description;
    }

    public String getSeverity() {
        return severity;
    }

    public String getSuggestion() {
        return suggestion;
    }

    public int getLineNumber() {
        return lineNumber;
    }

    public String getCodeEvidence() {
        return codeEvidence;
    }

    public CodeMethod getCodeMethod() {
        return codeMethod;
    }

    public void setCodeMethod(CodeMethod codeMethod) {
        this.codeMethod = codeMethod;
    }
}
