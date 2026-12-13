
package com.resume.buildgrapragviewer;

import java.util.List;

import org.springframework.data.neo4j.core.schema.Id;
import org.springframework.data.neo4j.core.schema.Node;
import org.springframework.data.neo4j.core.schema.Property;
import org.springframework.data.neo4j.core.schema.Relationship;

@Node("CodeFile")
public class CodeFile {

    @Id
    private String id;

    @Property("fileName")
    private String fileName;

    @Property("filePath")
    private String filePath;

    @Relationship(type = "CONTAINS", direction = Relationship.Direction.OUTGOING)
    private List<CodeMethod> methods;

    public CodeFile() {
    }

    public CodeFile(String id, String fileName, String filePath) {
        this.id = id;
        this.fileName = fileName;
        this.filePath = filePath;
    }

    public String getId() {
        return id;
    }

    public String getFileName() {
        return fileName;
    }

    public String getFilePath() {
        return filePath;
    }

    public List<CodeMethod> getMethods() {
        return methods;
    }

    public void setMethods(List<CodeMethod> methods) {
        this.methods = methods;
    }
}
