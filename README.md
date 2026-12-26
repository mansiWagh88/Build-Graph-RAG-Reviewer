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

## How it works
1. **Parse:** JavaParser reads the code and finds classes, methods and calls.
2. **Store:** each method becomes a node in Neo4j, and each call becomes a relationship.
3. **Explore:** the React app draws the graph.
4. **Analyze impact:** the app follows calls backwards from the selected method.
5. **Review:** rule-based checks run, and Gemini receives the code with its call context.

## Why a graph database?
Code is naturally connected: methods call other methods. A graph database stores these links directly, so "what depends on this method?" is a simple query.

## Tech stack
| Layer | Technology |
|---|---|
| Frontend | React, Vite, React Flow |
| Backend | Java 21, Spring Boot, Spring Security |
| Code analysis | JavaParser, JGit |
| Database | Neo4j |
| AI | Google Gemini |
| Email | Brevo |
| Hosting | Vercel and Render |

## API overview
| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/auth/register, /login, /google | Sign up and sign in |
| POST | /api/auth/forgot, /reset | Reset password |
| POST | /api/code/analyze | Analyze pasted code |
| POST | /api/code/analyze-project | Analyze a GitHub repository |
| POST | /api/code/static-review | Rule-based review |
| POST | /api/code/ai-review | Gemini review |
| POST | /api/code/generate-tests | Generate test cases |
| GET | /api/code/call-graph | Get your graph |
| GET | /api/code/affected | Find affected methods |

Endpoints under /api/code need a sign-in token.

## Security
- Passwords are stored as BCrypt hashes.
- Sign-in uses JWT tokens that expire after one hour.
- Email reset codes expire after 10 minutes.
- Secret keys are read from environment variables.

## Project structure
~~~text
Build-Graph-RAG-Reviewer
|-- src/main/java/        Spring Boot backend
|-- src/main/resources/   configuration
|-- frontend/src/         React app
|-- Dockerfile            deployment
|-- build.gradle          dependencies
~~~

## Limitations
- Only Java code is supported, and repositories must be public.
- Rule-based checks can give false warnings.
- Generated tests are shown but not run by the app.

## Future scope
- Pull request impact analysis
- Saved projects that you can switch between
- Safe sandbox for running generated tests
- Support for more languages

## Author
**Mansi Wagh**, Computer Engineering, NMIET