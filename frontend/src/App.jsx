
import { useState, useEffect, useMemo, useCallback } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  MarkerType
} from "@xyflow/react";

import "@xyflow/react/dist/style.css";
import "./App.css";

const API_BASE_URL = import.meta.env.VITE_API_URL
  || "https://build-graph-rag-reviewer.onrender.com";

/* =========================================
   METHOD NODE
========================================= */

async function askAi(path, task, language, sourceCode) {
  const java = language === "Java";
  const response = await fetch(`${API_BASE_URL}/api/code/${java ? path : "multi"}`, {
    method: "POST",
    headers: { "Content-Type": java ? "text/plain" : "application/json" },
    body: java ? sourceCode : JSON.stringify({ language, code: sourceCode, task })
  });
  let result = await response.text();
  if (!java && response.ok) result = JSON.parse(result).result;
  return { response, result };
}

function MethodNode({ data }) {
  return (
    <div
      className={`method-node ${
        data.affected ? "affected" : ""
      } ${data.selected ? "selected" : ""}`}
    >
      <Handle type="target" position={Position.Top} />

      <div className="node-top">
        <span className="node-indicator" />
        <span>
          {data.selected
            ? "SELECTED"
            : data.affected
            ? "AFFECTED"
            : "JAVA METHOD"}
        </span>
      </div>

      <strong>{data.label}</strong>
      <small>{data.className}</small>

      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

const nodeTypes = { method: MethodNode };
const graphModes = ["Folder", "Layer", "Churn", "Blast", "Code"];

/* =========================================
   GRAPH LAYOUT
========================================= */

function calculateLayout(items, edges, mode, selectedId, affectedIds) {
  const count = items.length;
  if (!count) return [];

  const positions = items.map(() => ({ x: 0, y: 0 }));

  if (mode === "Folder" || mode === "Code") {
    const groups = {};

    items.forEach((item, index) => {
      const name = item.className || "Unknown";
      if (!groups[name]) groups[name] = [];
      groups[name].push(index);
    });

    Object.values(groups).forEach((indices, groupIndex) => {
      indices.forEach((index, rowIndex) => {
        positions[index] = {
          x: groupIndex * 430,
          y: rowIndex * (mode === "Code" ? 200 : 240)
        };
      });
    });
  } else if (mode === "Layer") {
    const indexMap = new Map(
      items.map((item, index) => [item.id, index])
    );

    const depths = new Array(count).fill(0);

    for (let pass = 0; pass < count; pass++) {
      let changed = false;

      edges.forEach((edge) => {
        const source = indexMap.get(edge.source);
        const target = indexMap.get(edge.target);

        if (source === undefined || target === undefined) return;

        if (depths[target] < depths[source] + 1) {
          depths[target] = depths[source] + 1;
          changed = true;
        }
      });

      if (!changed) break;
    }

    const groups = {};

    depths.forEach((depth, index) => {
      if (!groups[depth]) groups[depth] = [];
      groups[depth].push(index);
    });

    let top = 0;
    Object.values(groups).forEach((indices) => {
      indices.forEach((index, i) => {
        positions[index] = { x: (i % 6) * 320, y: top + Math.floor(i / 6) * 180 };
      });
      top += Math.ceil(indices.length / 6) * 180 + 120;
    });
  } else if (mode === "Churn") {
    const connectionCount = {};

    items.forEach((item) => {
      connectionCount[item.id] = 0;
    });

    edges.forEach((edge) => {
      connectionCount[edge.source] =
        (connectionCount[edge.source] || 0) + 1;

      connectionCount[edge.target] =
        (connectionCount[edge.target] || 0) + 1;
    });

    const sorted = items
      .map((item, index) => ({ item, index }))
      .sort(
        (a, b) =>
          connectionCount[b.item.id] - connectionCount[a.item.id]
      );

    sorted.forEach(({ index }, rank) => {
      positions[index] = {
        x: Math.floor(rank / 5) * 430,
        y: (rank % 5) * 240
      };
    });
  } else if (mode === "Blast") {
    const selectedIndex = items.findIndex(
      (item) => item.id === selectedId
    );

    if (selectedIndex >= 0) {
      positions[selectedIndex] = { x: 0, y: 0 };

      let affectedIndex = 0;

      items.forEach((item, index) => {
        if (index === selectedIndex) return;

        if (affectedIds.has(item.id)) {
          const angle =
            (2 * Math.PI * affectedIndex) /
            Math.max(1, affectedIds.size);

          positions[index] = {
            x: Math.cos(angle) * 480,
            y: Math.sin(angle) * 340
          };

          affectedIndex++;
        } else {
          positions[index] = { x: 1800, y: 1800 };
        }
      });
    }
  }

  return positions;
}

/* =========================================
   MAIN APPLICATION
========================================= */

function App() {
  /* GRAPH STATE */

  const [methods, setMethods] = useState([]);
  const [selectedMethod, setSelectedMethod] = useState(null);
  const [affectedMethods, setAffectedMethods] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [activeTab, setActiveTab] = useState("details");
  const [activeNav, setActiveNav] = useState("Knowledge Graph");
  const [graphMode, setGraphMode] = useState("Layer");
  const [classFilter, setClassFilter] = useState("All");
  const [methodQuery, setMethodQuery] = useState("");

  /* SOURCE CODE STATE */

  const [sourceCode, setSourceCode] = useState("");
  const [language, setLanguage] = useState("Java");

  const [analyzingCode, setAnalyzingCode] = useState(false);
  const [analysisResult, setAnalysisResult] = useState("");
  const [analysisError, setAnalysisError] = useState("");

  /* PROJECT-WIDE SCANNING STATE */

  const [projectPath, setProjectPath] = useState("");
  const [scanningProject, setScanningProject] = useState(false);
  const [projectScanResult, setProjectScanResult] = useState("");
  const [projectScanError, setProjectScanError] = useState("");

  /* STATIC REVIEW STATE */

  const [staticFindings, setStaticFindings] = useState([]);
  const [staticReviewing, setStaticReviewing] = useState(false);
  const [staticReviewError, setStaticReviewError] = useState("");

  /* GEMINI REVIEW STATE */

  const [reviewResult, setReviewResult] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState("");

  /* TEST VERIFICATION STATE */

  const [testCode, setTestCode] = useState("");
  const [testResult, setTestResult] = useState("");
  const [generatingTests, setGeneratingTests] = useState(false);
  const [runningTests, setRunningTests] = useState(false);
  const [testError, setTestError] = useState("");

  /* GITHUB STATE */

  const [githubOwner, setGithubOwner] = useState("");
  const [githubRepository, setGithubRepository] = useState("");
  const [githubPullNumber, setGithubPullNumber] = useState("");

  const [githubReviewing, setGithubReviewing] = useState(false);
  const [githubReviewResult, setGithubReviewResult] = useState("");
  const [githubReviewError, setGithubReviewError] = useState("");

  /* =========================================
     LOAD KNOWLEDGE GRAPH
  ========================================= */

  const loadGraph = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/code/call-graph`
      );

      if (!response.ok) {
        throw new Error("Unable to load knowledge graph.");
      }

      const data = await response.json();
      setMethods(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGraph();
  }, [loadGraph]);

  /* =========================================
     FIND METHOD
  ========================================= */

  function findMethodById(id) {
    const method = methods.find(
      (item) => String(item.sourceId) === String(id)
    );

    if (method) return method;

    const target = methods.find(
      (item) => String(item.targetId) === String(id)
    );

    if (target) {
      return {
        sourceId: target.targetId,
        sourceClass: target.targetClass,
        sourceMethod: target.targetMethod
      };
    }

    return null;
  }

  /* =========================================
     SELECT METHOD AND FIND IMPACT
  ========================================= */

  async function selectMethod(method) {
    if (!method?.sourceId) return;

    setSelectedMethod(method);
    setAffectedMethods([]);
    setActiveTab("details");
    setActiveNav("Knowledge Graph");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/code/affected?methodId=${encodeURIComponent(
          method.sourceId
        )}`
      );

      if (!response.ok) {
        throw new Error("Unable to find affected methods.");
      }

      const data = await response.json();

      setAffectedMethods(
        data[0]?.affectedMethods || []
      );
    } catch (err) {
      setError(err.message);
    }
  }

  /* =========================================
     JAVA CODE ANALYSIS
  ========================================= */

  async function runJavaAnalysis() {
    if (!sourceCode.trim()) {
      setAnalysisError("Please enter Java code first.");
      return;
    }

    setAnalyzingCode(true);
    setAnalysisError("");
    setAnalysisResult("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/code/analyze`,
        {
          method: "POST",
          headers: {
            "Content-Type": "text/plain"
          },
          body: sourceCode
        }
      );

      const result = await response.text();

      if (!response.ok) {
        throw new Error(result || "Java analysis failed.");
      }

      setAnalysisResult(result);
      setSelectedMethod(null);
      setAffectedMethods([]);
      setGraphMode("Layer");
      setActiveNav("Knowledge Graph");
      setActiveTab("details");

      await loadGraph();
    } catch (err) {
      setAnalysisError(err.message);
    } finally {
      setAnalyzingCode(false);
    }
  }

  /* =========================================
     PROJECT-WIDE JAVA ANALYSIS
  ========================================= */

  async function runProjectAnalysis() {
    if (!projectPath.trim()) {
      setProjectScanError(
        "Please enter a public GitHub repository URL."
      );
      return;
    }

    setScanningProject(true);
    setProjectScanError("");
    setProjectScanResult("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/code/analyze-project`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            projectPath: projectPath.trim()
          })
        }
      );

      const result = await response.text();

      if (!response.ok) {
        throw new Error(result || "Project analysis failed.");
      }

      setProjectScanResult(result);
      setSelectedMethod(null);
      setAffectedMethods([]);
      setGraphMode("Layer");
      setActiveNav("Knowledge Graph");
      setActiveTab("details");

      await loadGraph();
    } catch (err) {
      setProjectScanError(
        err.message || "Project scanning failed."
      );
    } finally {
      setScanningProject(false);
    }
  }

  /* =========================================
     STATIC CODE REVIEW
  ========================================= */

  async function runStaticReview() {
    if (!sourceCode.trim()) {
      setStaticReviewError("Please enter Java code first.");
      setActiveNav("Code Review");
      setActiveTab("review");
      return;
    }

    setStaticReviewing(true);
    setStaticReviewError("");
    setStaticFindings([]);
    setActiveNav("Code Review");
    setActiveTab("review");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/code/static-review`,
        {
          method: "POST",
          headers: {
            "Content-Type": "text/plain"
          },
          body: sourceCode
        }
      );

      const result = await response.text();

      if (!response.ok) {
        throw new Error(result || "Static code review failed.");
      }

      const findings = result ? JSON.parse(result) : [];

      setStaticFindings(
        Array.isArray(findings) ? findings : []
      );
    } catch (err) {
      setStaticReviewError(err.message);
    } finally {
      setStaticReviewing(false);
    }
  }

  /* =========================================
     GEMINI AI CODE REVIEW
  ========================================= */

  async function analyzeCode() {
    if (!sourceCode.trim()) {
      setReviewError("Please enter Java code first.");
      setActiveNav("Code Review");
      setActiveTab("review");
      return;
    }

    setReviewing(true);
    setReviewError("");
    setReviewResult("");
    setActiveNav("Code Review");
    setActiveTab("review");

    try {
      const { response, result } = await askAi("ai-review", "review", language, sourceCode);

      if (!response.ok) {
        throw new Error(result || "Gemini review failed.");
      }

      setReviewResult(result);
    } catch (err) {
      setReviewError(err.message);
    } finally {
      setReviewing(false);
    }
  }

  /* =========================================
     GENERATE TESTS
  ========================================= */

  async function generateTests() {
    if (!sourceCode.trim()) {
      setTestError("Please enter Java code first.");
      setActiveNav("Test Verification");
      setActiveTab("tests");
      return;
    }

    setGeneratingTests(true);
    setTestError("");
    setTestCode("");
    setTestResult("");
    setActiveNav("Test Verification");
    setActiveTab("tests");

    try {
      const { response, result } = await askAi("generate-tests", "tests", language, sourceCode);

      if (!response.ok) {
        throw new Error(result || "Test generation failed.");
      }

      setTestCode(result);
    } catch (err) {
      setTestError(err.message);
    } finally {
      setGeneratingTests(false);
    }
  }

  /* =========================================
     VERIFY GENERATED TESTS
  ========================================= */

  async function runGeneratedTests() {
    if (!sourceCode.trim() || !testCode.trim()) {
      setTestError("Generate tests before running them.");
      return;
    }

    setRunningTests(true);
    setTestError("");
    setTestResult("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/code/verify-test`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            sourceCode,
            testCode
          })
        }
      );

      const result = await response.text();

      if (!response.ok) {
        throw new Error(result || "Test execution failed.");
      }

      setTestResult(result);
    } catch (err) {
      setTestError(err.message);
    } finally {
      setRunningTests(false);
    }
  }

  /* =========================================
     GITHUB PULL REQUEST REVIEW
  ========================================= */

  async function reviewGitHubPullRequest() {
    if (
      !githubOwner.trim() ||
      !githubRepository.trim() ||
      !githubPullNumber.trim()
    ) {
      setGithubReviewError(
        "Please enter the GitHub username, repository name and pull request number."
      );
      return;
    }

    const pullNumber = Number(githubPullNumber);

    if (!Number.isInteger(pullNumber) || pullNumber <= 0) {
      setGithubReviewError(
        "Please enter a valid pull request number."
      );
      return;
    }

    setGithubReviewing(true);
    setGithubReviewError("");
    setGithubReviewResult("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/code/github-pr-review`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            owner: githubOwner.trim(),
            repository: githubRepository.trim(),
            pullNumber
          })
        }
      );

      const result = await response.text();

      if (!response.ok) {
        throw new Error(
          result || "GitHub pull request review failed."
        );
      }

      setGithubReviewResult(result);
    } catch (err) {
      setGithubReviewError(err.message);
    } finally {
      setGithubReviewing(false);
    }
  }

  /* =========================================
     GRAPH DATA
  ========================================= */

  const graphData = useMemo(() => {
    const methodMap = new Map();
    const edgeMap = new Map();

    methods.forEach((method) => {
      if (method.sourceId) {
        methodMap.set(String(method.sourceId), {
          id: String(method.sourceId),
          label: method.sourceMethod || "Unknown method",
          className: method.sourceClass || "Java class",
          sourceId: method.sourceId
        });
      }

      if (method.targetId) {
        methodMap.set(String(method.targetId), {
          id: String(method.targetId),
          label: method.targetMethod || "Unknown method",
          className: method.targetClass || "Java class",
          sourceId: method.targetId
        });
      }

      if (method.sourceId && method.targetId) {
        const edgeId = `${method.sourceId}-${method.targetId}`;

        if (!edgeMap.has(edgeId)) {
          edgeMap.set(edgeId, {
            id: edgeId,
            source: String(method.sourceId),
            target: String(method.targetId),
            type: "default",
            animated: true,
            markerEnd: {
              type: MarkerType.ArrowClosed,
              color: "#778da9"
            },
            style: {
              stroke: "#778da9",
              strokeWidth: 2
            }
          });
        }
      }
    });

    const items = Array.from(methodMap.values());
    const edges = Array.from(edgeMap.values());

    const affectedIds = new Set(
      affectedMethods.map((method) => String(method.id))
    );

    const selectedId =
      selectedMethod?.sourceId != null
        ? String(selectedMethod.sourceId)
        : null;

    let visibleItems =
      graphMode === "Blast"
        ? selectedId
          ? items.filter(
              (item) =>
                item.id === selectedId ||
                affectedIds.has(item.id)
            )
          : []
        : items;

    if (items.some((item) => item.className === classFilter)) {
      const own = new Set(items.filter((i) => i.className === classFilter).map((i) => i.id));
      const keep = new Set(own);
      edges.forEach((e) => {
        if (own.has(e.source)) keep.add(e.target);
        if (own.has(e.target)) keep.add(e.source);
      });
      visibleItems = visibleItems.filter((item) => keep.has(item.id));
    }

    const positions = calculateLayout(
      visibleItems,
      edges,
      graphMode,
      selectedId,
      affectedIds
    );

    const nodes = visibleItems.map((method) => {
      const index = visibleItems.findIndex(
        (item) => item.id === method.id
      );

      return {
        id: method.id,
        type: "method",
        position: positions[index],
        data: {
          label: method.label,
          className: method.className,
          selected: selectedId === method.id,
          affected: affectedIds.has(method.id)
        }
      };
    });

    const visibleIds = new Set(
      visibleItems.map((item) => item.id)
    );

    const visibleEdges = edges.filter(
      (edge) =>
        visibleIds.has(edge.source) &&
        visibleIds.has(edge.target)
    );

    return {
      nodes,
      edges: visibleEdges,
      items,
      relationshipCount: edges.length
    };
  }, [
    methods,
    selectedMethod,
    affectedMethods, graphMode, classFilter]);

  /* =========================================
     GROUP METHODS BY CLASS
  ========================================= */

  const groupedMethods = useMemo(() => {
    const groups = {};

    graphData.items.forEach((method) => {
      const name = method.className || "Unknown Class";

      if (!groups[name]) groups[name] = [];
      groups[name].push(method);
    });

    return groups;
  }, [graphData.items]);

  const relationshipCount = graphData.relationshipCount;

  const selectedInfo = selectedMethod
    ? `${selectedMethod.sourceClass}.${selectedMethod.sourceMethod}()`
    : "No method selected";

  /* =========================================
     SEVERITY STYLE
  ========================================= */

  function getSeverityStyle(severity) {
    const level = (severity || "").toUpperCase();

    if (level === "HIGH") {
      return {
        background: "rgba(239, 68, 68, 0.16)",
        color: "#ff7777",
        border: "1px solid rgba(239, 68, 68, 0.4)"
      };
    }

    if (level === "MEDIUM") {
      return {
        background: "rgba(245, 158, 11, 0.16)",
        color: "#fbbf24",
        border: "1px solid rgba(245, 158, 11, 0.4)"
      };
    }

    return {
      background: "rgba(34, 197, 94, 0.14)",
      color: "#6ee7a0",
      border: "1px solid rgba(34, 197, 94, 0.35)"
    };
  }

  /* =========================================
     NAVIGATION
  ========================================= */

  function navigateTo(item) {
    setActiveNav(item);

    if (item === "Code Review") {
      setActiveTab("review");
    } else if (item === "Test Verification") {
      setActiveTab("tests");
    } else if (
      item === "Knowledge Graph" ||
      item === "Overview"
    ) {
      setActiveTab("details");
    }
  }

  /* =========================================
     RENDER
  ========================================= */

  return (
    <div className="app-shell">

      {/* LEFT SIDEBAR */}

      <aside className="sidebar">

        <div className="brand">
          <div className="brand-icon">G</div>

          <div>
            <h2>
              Graph<span>RAG</span>
            </h2>
            <small>CODE INTELLIGENCE</small>
          </div>
        </div>

        <div className="sidebar-section">
          <p className="section-label">WORKSPACE</p>

          {[
            "Overview",
            "Code Review",
            "Knowledge Graph",
            "Test Verification"
          ].map((item) => (
            <button
              key={item}
              className={`nav-item ${
                activeNav === item ? "active" : ""
              }`}
              onClick={() => navigateTo(item)}
            >
              <span className="nav-symbol">
                {item === "Overview"
                  ? "▦"
                  : item === "Code Review"
                  ? "⌘"
                  : item === "Knowledge Graph"
                  ? "◈"
                  : "✓"}
              </span>

              {item}
            </button>
          ))}
        </div>

        <div className="project-explorer">
          <p className="section-label">METHOD EXPLORER</p>

          <div className="explorer-heading">
            <span>▾</span>
            JAVA METHODS
            <span className="count">
              {graphData.items.length}
            </span>
          </div>

          <div className="method-list">
            {graphData.items.filter((m) => `${m.className}.${m.label}`.toLowerCase().includes(methodQuery.toLowerCase())).map((method) => (
              <button
                key={method.id}
                className={`method-list-item ${
                  selectedMethod?.sourceId != null &&
                  String(selectedMethod.sourceId) === method.id
                    ? "chosen"
                    : ""
                }`}
                onClick={() => {
                  const found = findMethodById(method.id);
                  if (found) selectMethod(found);
                }}
              >
                <span className="method-dot" />
                {method.label}()
              </button>
            ))}

            {graphData.items.length === 0 && (
              <p className="muted-text">
                No methods available.
              </p>
            )}
          </div>
        </div>

        <div className="sidebar-footer">
          <span className="online-dot" />

          <div>
            <strong>System Online</strong>
            <small>Neo4j connection active</small>
          </div>
        </div>
      </aside>

      {/* MAIN WORKSPACE */}

      <main className="main-workspace">

        <header className="topbar">
          <div>
            <div className="breadcrumb">
              Workspace / <span>{activeNav}</span>
            </div>

            <h1>Code Intelligence Workspace</h1>

            <p>
              Explore code dependencies, analyze impact and review Java methods.
            </p>
          </div>

          <div className="top-actions">
            <span className="connection-badge">
              <span className="online-dot" />
              Connected
            </span>

            <button
              className="refresh-button"
              onClick={loadGraph}
              disabled={loading}
            >
              {loading ? "Loading..." : "↻ Refresh"}
            </button>
          </div>
        </header>

        {/* STATISTICS */}

        <section className="graph-stats">

          <div className="mini-stat">
            <span className="stat-icon purple">◈</span>
            <div>
              <small>Total Methods</small>
              <strong>{graphData.items.length}</strong>
            </div>
          </div>

          <div className="mini-stat">
            <span className="stat-icon blue">⌁</span>
            <div>
              <small>Relationships</small>
              <strong>{relationshipCount}</strong>
            </div>
          </div>

          <div className="mini-stat">
            <span className="stat-icon orange">◎</span>
            <div>
              <small>Affected Methods</small>
              <strong>{affectedMethods.length}</strong>
            </div>
          </div>

          <div className="mini-stat">
            <span className="stat-icon green">✦</span>
            <div>
              <small>AI Engine</small>
              <strong>Gemini</strong>
            </div>
          </div>

        </section>

        {/* DEPENDENCY GRAPH */}

        <section className="graph-section">

          <div className="graph-toolbar">
            <div>
              <h2>Dependency Graph</h2>
              <p>
                Interactive visualization of your Java codebase
              </p>
            </div>

            <div className="graph-legend">
              <span>
                <i className="legend-dot normal" />
                Method
              </span>

              <span>
                <i className="legend-dot affected-legend" />
                Affected
              </span>

              <span>
                <i className="legend-dot selected-legend" />
                Selected
              </span>
            </div>
          </div>

          <div className="graph-mode-toolbar">
            <span className="mode-label">VISUALIZATION</span>
            <input type="search" className="method-search" list="method-options"
              placeholder="Search method..." aria-label="Search method" value={methodQuery}
              onChange={(e) => {
                const text = e.target.value;
                setMethodQuery(text);
                const hit = graphData.items.find((m) => `${m.className}.${m.label}` === text);
                const found = hit && findMethodById(hit.id);
                if (found) { setClassFilter("All"); selectMethod(found); }
              }} />
            <datalist id="method-options">
              {graphData.items.map((m) => <option key={m.id} value={`${m.className}.${m.label}`} />)}
            </datalist>
            <select className="graph-mode-button" aria-label="Filter by class"
              value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
              <option value="All">All classes</option>
              {Object.keys(groupedMethods).sort().map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>

            {graphModes.map((mode) => (
              <button
                key={mode}
                className={`graph-mode-button ${
                  graphMode === mode ? "active" : ""
                }`}
                onClick={() => setGraphMode(mode)}
              >
                {mode}
              </button>
            ))}
          </div>

          {graphMode === "Churn" && (
            <div className="mode-notice">
              Churn view currently uses method connection count as a proxy.
              Git commit history is not connected yet.
            </div>
          )}

          {graphMode === "Blast" && !selectedMethod && (
            <div className="graph-message">
              Select a method from the graph or Method Explorer to view its impact.
            </div>
          )}

          {loading && (
            <div className="graph-message">
              Loading knowledge graph...
            </div>
          )}

          {error && (
            <div className="error-message">{error}</div>
          )}

          {graphMode === "Code" && !loading && (
            <div className="code-mode-container">
              {Object.entries(groupedMethods).map(
                ([className, classMethods]) => (
                  <div
                    className="code-class-card"
                    key={className}
                  >
                    <div className="code-class-heading">
                      <strong>▣ {className}</strong>
                      <small>
                        {classMethods.length} methods
                      </small>
                    </div>

                    {classMethods.map((method) => (
                      <button
                        key={method.id}
                        className={`code-method-row ${
                          selectedMethod?.sourceId != null &&
                          String(selectedMethod.sourceId) === method.id
                            ? "chosen"
                            : ""
                        }`}
                        onClick={() => {
                          const found = findMethodById(method.id);
                          if (found) selectMethod(found);
                        }}
                      >
                        <span className="method-dot" />
                        {method.label}()
                        <small>JAVA</small>
                      </button>
                    ))}
                  </div>
                )
              )}

              {graphData.items.length === 0 && (
                <div className="graph-message">
                  No methods found. Analyze Java code first.
                </div>
              )}
            </div>
          )}

          {graphMode !== "Code" &&
            graphMode !== "Blast" &&
            !loading &&
            graphData.nodes.length === 0 && (
              <div className="graph-message">
                No methods found. Analyze Java code and refresh the graph.
              </div>
            )}

          {graphMode === "Blast" &&
            selectedMethod &&
            !loading &&
            graphData.nodes.length === 0 && (
              <div className="graph-message">
                No affected methods found for this selection.
              </div>
            )}

          {graphMode !== "Code" &&
            !(graphMode === "Blast" && !selectedMethod) &&
            !loading &&
            graphData.nodes.length > 0 && (
              <div className="flow-container">
                <ReactFlow key={graphMode + classFilter} nodes={graphData.nodes}
                  edges={graphData.edges}
                  nodeTypes={nodeTypes}
                  onNodeClick={(_, node) => {
                    const method = findMethodById(node.id);
                    if (method) selectMethod(method);
                  }}
                  fitView
                  fitViewOptions={{
                    padding: 0.3,
                    minZoom: 0.15,
                    maxZoom: 1
                  }}
                  minZoom={0.15}
                  maxZoom={2}
                  nodesDraggable
                  nodesConnectable={false}
                  elementsSelectable
                  proOptions={{ hideAttribution: true }}
                >
                  <Background
                    color="#30383c"
                    gap={25}
                    size={1}
                    variant="dots"
                  />

                  <Controls />

                  <MiniMap
                    nodeColor={(node) =>
                      node.data?.selected
                        ? "#67d69b"
                        : node.data?.affected
                        ? "#ffb703"
                        : "#778da9"
                    }
                    maskColor="rgba(5, 8, 10, 0.75)"
                  />
                </ReactFlow>
              </div>
            )}

        </section>

        {/* PROJECT-WIDE JAVA SCANNER */}

        <section className="code-section">

          <div className="section-heading">
            <div>
              <h2>Project-Wide Java Scanner</h2>
              <p>
                Scan a public GitHub Java repository and build its Knowledge Graph.
              </p>
            </div>

            <span className="language-tag">JAVA</span>
          </div>

          <input
            type="text"
            className="github-form-input"
            value={projectPath}
            onChange={(e) => setProjectPath(e.target.value)}
            placeholder="https://github.com/username/repository"
            autoComplete="off"
          />

          <button
            className="action-button"
            onClick={runProjectAnalysis}
            disabled={scanningProject}
          >
            {scanningProject
              ? "Scanning Entire Project..."
              : "⚙ Analyze Entire Java Project"}
          </button>

          {projectScanError && (
            <p className="error-message">{projectScanError}</p>
          )}

          {projectScanResult && (
            <pre className="output-box">
              {projectScanResult}
            </pre>
          )}

        </section>

        {/* SOURCE CODE ANALYZER */}

        <section className="code-section">

          <div className="section-heading">
            <div>
              <h2>Source Code Analyzer</h2>
              <p>
                Submit Java source code for analysis and Gemini review
              </p>
            </div>

            <span className="language-tag">JAVA</span>
          </div>

          <select className="graph-mode-button" aria-label="Programming language"
            value={language} onChange={(e) => setLanguage(e.target.value)}>
            {["Java", "Python", "JavaScript", "TypeScript", "C", "C++", "C#", "Go", "PHP"].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>

          <textarea
            className="source-editor"
            value={sourceCode}
            onChange={(e) => setSourceCode(e.target.value)}
            placeholder="// Paste your source code here..."
            spellCheck="false"
          />

          <button
            className="action-button"
            onClick={runJavaAnalysis}
            disabled={analyzingCode || language !== "Java"}
          >
            {analyzingCode
              ? "Analyzing Java..."
              : "⚙ Analyze Java Code"}
          </button>

          {analysisError && (
            <p className="error-message">{analysisError}</p>
          )}

          {analysisResult && (
            <pre className="output-box">{analysisResult}</pre>
          )}

          <button
            className="action-button"
            onClick={runStaticReview}
            disabled={staticReviewing || language !== "Java"}
          >
            {staticReviewing
              ? "Running Static Review..."
              : "⚙ Run Static Code Review"}
          </button>

          <button
            className="action-button"
            onClick={analyzeCode}
            disabled={reviewing}
          >
            {reviewing
              ? "Reviewing..."
              : "✦ Analyze Code with Gemini"}
          </button>

        </section>
      </main>

      {/* RIGHT INSPECTOR */}

      <aside className="inspector">

        <div className="inspector-header">
          <div>
            <span className="ai-label">
              <span className="online-dot" />
              AI ASSISTANT
            </span>

            <h2>Code Inspector</h2>
          </div>

          <span className="gemini-badge">✦ GEMINI</span>
        </div>

        {activeNav !== "GitHub PR Review" && (
          <div className="inspector-tabs">
            <button
              className={
                activeTab === "details"
                  ? "tab active-tab"
                  : "tab"
              }
              onClick={() => setActiveTab("details")}
            >
              Details
            </button>

            <button
              className={
                activeTab === "review"
                  ? "tab active-tab"
                  : "tab"
              }
              onClick={() => setActiveTab("review")}
            >
              Code Review
            </button>

            <button
              className={
                activeTab === "tests"
                  ? "tab active-tab"
                  : "tab"
              }
              onClick={() => setActiveTab("tests")}
            >
              Tests
            </button>
          </div>
        )}

        {/* DETAILS TAB */}

        {activeNav !== "GitHub PR Review" &&
          activeTab === "details" && (
            <div className="inspector-content">

              <div className="detail-card">
                <span className="detail-label">
                  SELECTED METHOD
                </span>

                <h3>{selectedInfo}</h3>

                <p>
                  Click a node in the dependency graph to inspect its impact.
                </p>
              </div>

              <div className="detail-block">
                <h3>Change Impact Analysis</h3>

                <div className="impact-number">
                  {affectedMethods.length}
                </div>

                <p>
                  Methods potentially affected by the selected method.
                </p>
              </div>

              <div className="detail-block">
                <h3>Affected Methods</h3>

                {affectedMethods.length === 0 ? (
                  <p className="muted-text">
                    No affected methods found. Select a method to inspect dependencies.
                  </p>
                ) : (
                  affectedMethods.map((method) => (
                    <div
                      className="affected-item"
                      key={method.id}
                    >
                      <span className="method-dot affected-dot" />

                      <span>
                        {method.className}.{method.methodName}()
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="detail-block">
                <h3>Graph Summary</h3>

                <div className="summary-row">
                  <span>Methods</span>
                  <strong>{graphData.items.length}</strong>
                </div>

                <div className="summary-row">
                  <span>Connections</span>
                  <strong>{relationshipCount}</strong>
                </div>

                <div className="summary-row">
                  <span>Database</span>
                  <strong className="green-text">Neo4j</strong>
                </div>
              </div>

            </div>
          )}

        {/* CODE REVIEW TAB */}

        {activeNav !== "GitHub PR Review" &&
          activeTab === "review" && (
            <div className="inspector-content">

              <div className="detail-block">
                <h3>Static Code Review</h3>

                <p className="muted-text">
                  Rule-based analysis that identifies code issues with severity,
                  line numbers and evidence.
                </p>

                <button
                  className="action-button full-button"
                  onClick={runStaticReview}
                  disabled={staticReviewing || language !== "Java"}
                >
                  {staticReviewing
                    ? "Analyzing..."
                    : "⚙ Run Static Review"}
                </button>
              </div>

              {staticReviewError && (
                <p className="error-message">
                  {staticReviewError}
                </p>
              )}

              {staticReviewing && (
                <p className="muted-text">
                  Checking your Java code for issues...
                </p>
              )}

              {!staticReviewing &&
                staticFindings.length > 0 && (
                  <div className="detail-block">
                    <h3>
                      Static Findings ({staticFindings.length})
                    </h3>

                    {staticFindings.map((finding, index) => (
                      <div
                        className="finding-card"
                        key={finding.id || index}
                      >
                        <div className="finding-header">
                          <strong>
                            {finding.issueType || "Code Issue"}
                          </strong>

                          <span
                            className="finding-severity"
                            style={getSeverityStyle(finding.severity)}
                          >
                            {finding.severity || "LOW"}
                          </span>
                        </div>

                        <p className="muted-text finding-description">
                          {finding.description ||
                            "No description available."}
                        </p>

                        <div className="finding-line">
                          Line Number:{" "}
                          {finding.lineNumber ?? "Not available"}
                        </div>

                        <div className="finding-evidence">
                          <strong>CODE EVIDENCE</strong>

                          <pre>
                            {finding.codeEvidence ||
                              "No code evidence available."}
                          </pre>
                        </div>

                        <div className="finding-suggestion">
                          <strong>SUGGESTED FIX</strong>

                          <p>
                            {finding.suggestion ||
                              "No suggestion available."}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

              {!staticReviewing &&
                staticFindings.length === 0 &&
                !staticReviewError && (
                  <p className="muted-text">
                    No static findings yet. Click Run Static Review to analyze your code.
                  </p>
                )}

              <div className="detail-block">
                <h3>Gemini Code Review</h3>

                <p className="muted-text">
                  Gemini provides an additional AI-generated review of your source code.
                </p>

                <button
                  className="action-button full-button"
                  onClick={analyzeCode}
                  disabled={reviewing}
                >
                  {reviewing
                    ? "Reviewing..."
                    : "✦ Run AI Review"}
                </button>
              </div>

              {reviewError && (
                <p className="error-message">{reviewError}</p>
              )}

              {reviewing && (
                <p className="muted-text">
                  Gemini is analyzing your code...
                </p>
              )}

              {reviewResult && (
                <pre className="output-box">
                  {reviewResult}
                </pre>
              )}

              {!reviewResult &&
                !reviewing &&
                !reviewError && (
                  <p className="muted-text">
                    Your Gemini AI findings will appear here.
                  </p>
                )}

            </div>
          )}

        {/* TEST VERIFICATION TAB */}

        {activeNav !== "GitHub PR Review" &&
          activeTab === "tests" && (
            <div className="inspector-content">

              <div className="detail-block">
                <h3>Generated Test Verification</h3>

                <p className="muted-text">
                  Generate Java test cases for your source code.
                </p>

                <button
                  className="action-button full-button"
                  onClick={generateTests}
                  disabled={generatingTests || runningTests}
                >
                  {generatingTests
                    ? "Generating..."
                    : "✦ Generate Tests"}
                </button>
              </div>

              {testError && (
                <p className="error-message">{testError}</p>
              )}

              {testCode && (
                <div className="detail-block">
                  <h3>Generated Code</h3>

                  <pre className="output-box">
                    {testCode}
                  </pre>
                </div>
              )}

              {testResult && (
                <div className="detail-block">
                  <h3>Execution Result</h3>

                  <pre className="output-box">
                    {testResult}
                  </pre>
                </div>
              )}

              {!testCode && !generatingTests && (
                <p className="muted-text">
                  No generated tests yet.
                </p>
              )}

            </div>
          )}

        {/* GITHUB PR REVIEW */}

        {activeNav === "GitHub PR Review" && (
          <div className="inspector-content">

            <div className="detail-block">
              <h3>GitHub Pull Request Review</h3>

              <p className="muted-text">
                Enter your GitHub repository details. Gemini will analyze the
                changed files and post an AI review on the pull request.
              </p>

              <label className="github-form-label">
                GITHUB USERNAME / OWNER
              </label>

              <input
                type="text"
                className="github-form-input"
                value={githubOwner}
                onChange={(e) => setGithubOwner(e.target.value)}
                placeholder="e.g. octocat"
                autoComplete="off"
              />

              <label className="github-form-label">
                REPOSITORY NAME
              </label>

              <input
                type="text"
                className="github-form-input"
                value={githubRepository}
                onChange={(e) =>
                  setGithubRepository(e.target.value)
                }
                placeholder="e.g. my-java-project"
                autoComplete="off"
              />

              <label className="github-form-label">
                PULL REQUEST NUMBER
              </label>

              <input
                type="number"
                min="1"
                className="github-form-input"
                value={githubPullNumber}
                onChange={(e) =>
                  setGithubPullNumber(e.target.value)
                }
                placeholder="e.g. 12"
              />

              <button
                type="button"
                className="action-button full-button"
                onClick={reviewGitHubPullRequest}
                disabled={githubReviewing}
              >
                {githubReviewing
                  ? "Reviewing Pull Request..."
                  : "✦ Review GitHub Pull Request"}
              </button>
            </div>

            {githubReviewing && (
              <p className="muted-text">
                Gemini is analyzing your pull request. Please wait...
              </p>
            )}

            {githubReviewError && (
              <div className="detail-block">
                <h3>Review Error</h3>

                <p className="error-message">
                  {githubReviewError}
                </p>
              </div>
            )}

            {githubReviewResult && (
              <div className="detail-block">
                <h3>Review Result</h3>

                <pre className="output-box">
                  {githubReviewResult}
                </pre>
              </div>
            )}

          </div>
        )}

        <div className="inspector-footer">
          <span className="online-dot" />
          Gemini AI and Neo4j services
        </div>

      </aside>
    </div>
  );
}

export default App;
