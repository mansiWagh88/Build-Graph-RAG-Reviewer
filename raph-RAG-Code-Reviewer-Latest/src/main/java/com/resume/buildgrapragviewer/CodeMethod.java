
package com.resume.buildgrapragviewer;

import java.util.List;

import org.springframework.data.neo4j.core.schema.Id;
import org.springframework.data.neo4j.core.schema.Node;
import org.springframework.data.neo4j.core.schema.Property;
import org.springframework.data.neo4j.core.schema.Relationship;

@Node("CodeMethod")
public class CodeMethod {

    @Id
    private String id;

    @Property("methodName")
    private String methodName;

    @Property("returnType")
    private String returnType;

    @Property("className")
    private String className;

    @Relationship(type = "HAS_FINDING", direction = Relationship.Direction.OUTGOING)
    private List<ReviewFinding> findings;

    @Relationship(type = "CALLS", direction = Relationship.Direction.OUTGOING)
    private List<CodeMethod> calledMethods;

    public CodeMethod() {
    }

    public CodeMethod(String id, String methodName,
                      String returnType, String className) {
        this.id = id;
        this.methodName = methodName;
        this.returnType = returnType;
        this.className = className;
    }

    public String getId() {
        return id;
    }

    public String getMethodName() {
        return methodName;
    }

    public String getReturnType() {
        return returnType;
    }

    public String getClassName() {
        return className;
    }

    public List<ReviewFinding> getFindings() {
        return findings;
    }

    public void setFindings(List<ReviewFinding> findings) {
        this.findings = findings;
    }

    public List<CodeMethod> getCalledMethods() {
        return calledMethods;
    }

    public void setCalledMethods(List<CodeMethod> calledMethods) {
        this.calledMethods = calledMethods;
    }
}
