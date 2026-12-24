# Graph RAG Code Reviewer

**AI-Powered Java Code Analysis and Intelligent Review Using Knowledge Graphs**

An AI-assisted code review platform that combines Graph Retrieval-Augmented Generation (Graph RAG), static analysis, and Gemini AI to analyze Java code, explore method relationships, and identify potential code quality issues.

---

## Features

- **Java Code Analysis** – Extracts methods and relationships from Java source code.
- **Exact Method Resolution** – Identifies method calls and their connections.
- **Severity-Based Findings** – Displays issues with severity levels and supporting evidence.
- **Generated Test Verification** – Compiles and executes generated Java tests.
- **Interactive Knowledge Graph** – Visualizes method relationships and highlights selected methods.
- **GitHub PR Review** – Supports automated code review for GitHub pull requests.
- **AI-Assisted Review** – Uses Gemini AI to generate code review insights.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, HTML, CSS, JavaScript |
| Backend | Java, Spring Boot |
| Code Parsing | JavaParser |
| Graph Database | Neo4j |
| AI Model | Google Gemini API |
| Build Tool | Gradle |
| Version Control | Git, GitHub |
| Deployment | Vercel, Render |

## Architecture

```text
Developer
    |
    v
React Frontend
    |
    v
Spring Boot Backend
    |
    v
JavaParser
    |
    v
Method Extraction
    |
    v
Relationship Resolution
    |
    v
Neo4j Knowledge Graph
    |
    v
Static Analysis + Gemini AI
    |
    v
Code Review Results
    |
    v
Interactive Dashboard
```

## Workflow

1. Submit Java source code through the application.
2. Parse the source code using JavaParser.
3. Extract methods and resolve method relationships.
4. Store code information in Neo4j.
5. Perform static analysis and AI-assisted review.
6. Display findings and graph visualizations.
7. Support GitHub pull request review.

## Live Demo

- **Frontend:** [Open Application](https://build-graph-rag-reviewer.vercel.app/)
- **Backend:** [Render Deployment](https://build-graph-rag-reviewer.onrender.com)

## Installation

### Prerequisites

- Java JDK 21
- IntelliJ IDEA
- Git
- Neo4j database
- Gemini API key
- GitHub token (for PR integration)

### 1. Clone the Repository

```bash
git clone https://github.com/mansiWagh88/Build-Graph-RAG-Reviewer.git
```

### 2. Configure Environment Variables

Set the following environment variables:

```properties
NEO4J_PASSWORD=your_neo4j_password
GEMINI_API_KEY=your_gemini_api_key
GITHUB_TOKEN=your_github_token
```

**Note:** Never commit credentials or API keys to the repository.

### 3. Run the Backend

Open the project in IntelliJ IDEA and execute:

```powershell
.\gradlew.bat bootRun
```

Wait for Spring Boot to start successfully.

## Future Enhancements

- Improve AI-generated test reliability.
- Extend support for additional programming languages.
- Enhance code change impact analysis.
- Improve graph-based code review recommendations.

## Author

**Mansi Wagh**  
Computer Engineering

[GitHub Profile](https://github.com/mansiWagh88)

[Project Repository](https://github.com/mansiWagh88/Build-Graph-RAG-Reviewer)

---

*An academic project exploring the integration of Knowledge Graphs and Large Language Models in software engineering.*
