<div align="center">

# GraphRAG Code Reviewer

### Know what breaks before you change it

![Java](https://img.shields.io/badge/Java-21-orange)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.2-brightgreen)
![Neo4j](https://img.shields.io/badge/Neo4j-Graph%20DB-blue)
![React](https://img.shields.io/badge/React-Vite-61dafb)
![Gemini](https://img.shields.io/badge/AI-Gemini-purple)

**[Open the live demo](https://build-graph-rag-reviewer.vercel.app)** (the first request can take about a minute)

</div>

## The problem
A small change to one method can break others that depend on it. This app turns Java code into a graph, shows what a change can affect, and reviews the code with AI.

## Features
| Feature | What it does |
|---|---|
| Dependency graph | Shows which methods call each other, with search and class filter |
| Impact analysis | Highlights the methods that depend on the one you select |
| Static review | Rule-based checks with severity and suggestions |
| AI review | Gemini reviews the code with call-graph context |
| Test generation | Creates Java test cases |
| Repository scan | Analyzes a public GitHub Java repository |
| Secure accounts | Username or Google sign-in, separate graph per user |
| History and reset | Past analyses, and password reset by email code |

## Architecture
~~~mermaid
flowchart LR
    U[User] --> R[React app on Vercel]
    R -->|JWT| S[Spring Boot API on Render]
    S --> P[JavaParser]
    P --> N[(Neo4j graph)]
    S --> G[Gemini AI]
    N -->|call context| G
    S --> E[Brevo email]
~~~

## Try it
Sign in, paste this code and click **Analyze Java Code**. Then click applyDiscount.

~~~java
public class OrderService {
    void placeOrder() { calculateTotal(500); }
    int calculateTotal(int price) { return applyDiscount(price); }
    int applyDiscount(int price) { return price - 50; }
}
~~~

## Run locally
Set NEO4J_PASSWORD, GEMINI_API_KEY, GITHUB_TOKEN, JWT_SECRET (32+ characters), BREVO_API_KEY and MAIL_FROM. Put your own Neo4j address in application.properties.

~~~bash
./gradlew bootRun
cd frontend
npm install
VITE_API_URL=http://localhost:8080 npm run dev
~~~

## Author
**Mansi Wagh**, Computer Engineering, NMIET