# GraphRAG Code Reviewer

Know what breaks before you change it. This web app turns Java code into a method graph, shows what a change can affect, and reviews the code with AI.

**Live demo:** https://build-graph-rag-reviewer.vercel.app
(Free hosting: the first request can take about a minute.)

## Features
- Method dependency graph, with class filter and method search
- Change impact analysis: see the methods that depend on a selected method
- Rule-based static review
- Gemini AI review that receives call-graph and static-finding context
- Java test case generation
- Public GitHub repository scanning
- Sign-in with username or Google, with a separate graph for each user
- Analysis history and password reset by email code

## Tech stack
- Backend: Java 21, Spring Boot, Spring Security (JWT), JavaParser, JGit
- Database: Neo4j
- AI: Google Gemini
- Frontend: React, Vite, React Flow
- Hosting: Render (backend), Vercel (frontend)

## How it works
1. JavaParser reads the code and finds methods and calls.
2. They are stored in Neo4j as `CodeMethod` nodes with `CALLS` relationships.
3. Impact analysis follows those relationships backwards.
4. The AI review sends the code, its call links and static findings to Gemini.

## Run locally
Set these environment variables: `NEO4J_PASSWORD`, `GEMINI_API_KEY`, `GITHUB_TOKEN`, `JWT_SECRET` (32+ characters), and for email reset `BREVO_API_KEY` and `MAIL_FROM`.
Change the Neo4j address in `application.properties` to your own.
