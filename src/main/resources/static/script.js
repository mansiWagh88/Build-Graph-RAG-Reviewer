
async function reviewCode() {

    const code = document.getElementById("codeInput").value;
    const result = document.getElementById("result");
    const button = document.getElementById("reviewButton");

    if (code.trim() === "") {
        result.textContent = "Please paste your Java code first.";
        return;
    }

    button.disabled = true;
    button.textContent = "Analyzing Code...";

    result.textContent =
        "Analyzing your Java code...\n\n" +
        "Connecting to Gemini AI...\n" +
        "Retrieving previous findings from Neo4j...\n" +
        "Generating code review...";

    try {

        const response = await fetch("/api/code/ai-review", {
            method: "POST",
            headers: {
                "Content-Type": "text/plain"
            },
            body: code
        });

        if (!response.ok) {
            throw new Error("Server error: " + response.status);
        }

        const review = await response.text();
        result.textContent = review;

        // Refresh graph after code review.
        await loadCallGraph();

    } catch (error) {

        result.textContent =
            "Unable to complete code review.\n\n" +
            error.message;

    } finally {

        button.disabled = false;
        button.textContent = "✦ Analyze Code";
    }
}


// Store currently loaded graph data.
let callGraphData = [];


// Load all methods and their relationships.
async function loadCallGraph() {

    const graph = document.getElementById("callGraph");

    graph.textContent = "Loading knowledge graph...";

    try {

        const response = await fetch("/api/code/call-graph");

        if (!response.ok) {
            throw new Error("Server error: " + response.status);
        }

        callGraphData = await response.json();

        renderCallGraph();

    } catch (error) {

        graph.textContent =
            "Unable to load call graph: " + error.message;
    }
}


// Display methods as selectable nodes.
function renderCallGraph(affectedIds = [], selectedId = null) {

    const graph = document.getElementById("callGraph");

    graph.replaceChildren();

    if (callGraphData.length === 0) {
        graph.textContent = "No methods found in the knowledge graph.";
        return;
    }

    const affectedSet = new Set(affectedIds);

    callGraphData.forEach(method => {

        const node = document.createElement("button");

        node.className = "method-node";

        if (affectedSet.has(method.sourceId)) {
            node.classList.add("affected-node");
        }

        if (method.sourceId === selectedId) {
            node.classList.add("selected-node");
        }

        node.textContent =
            method.sourceClass + "." + method.sourceMethod + "()";

        node.title = "Click to view affected methods";

        node.addEventListener("click", () => {
            selectMethod(method);
        });

        graph.appendChild(node);

        if (method.targetId) {

            const arrow = document.createElement("div");

            arrow.className = "graph-arrow";

            arrow.textContent =
                "↓ " + method.targetClass + "." +
                method.targetMethod + "()";

            graph.appendChild(arrow);
        }

    });
}


// Select a method and find its affected methods.
async function selectMethod(method) {

    const details = document.getElementById("graphDetails");

    details.textContent = "Finding affected methods...";

    try {

        const response = await fetch(
            "/api/code/affected?methodId=" +
            encodeURIComponent(method.sourceId)
        );

        if (!response.ok) {
            throw new Error("Server error: " + response.status);
        }

        const data = await response.json();

        const affectedMethods = data[0]?.affectedMethods || [];

        const affectedIds = affectedMethods.map(
            item => item.id
        );

        renderCallGraph(affectedIds, method.sourceId);

        details.replaceChildren();

        const heading = document.createElement("h3");

        heading.textContent =
            "Selected: " + method.sourceClass +
            "." + method.sourceMethod + "()";

        details.appendChild(heading);

        const subtitle = document.createElement("p");

        subtitle.textContent =
            affectedMethods.length +
            " affected method(s) found.";

        details.appendChild(subtitle);

        if (affectedMethods.length === 0) {

            const message = document.createElement("p");

            message.textContent =
                "No methods depend on this method.";

            details.appendChild(message);

        } else {

            affectedMethods.forEach(item => {

                const methodItem = document.createElement("div");

                methodItem.className = "affected-method-item";

                methodItem.textContent =
                    item.className + "." + item.methodName + "()";

                details.appendChild(methodItem);
            });
        }

    } catch (error) {

        details.textContent =
            "Unable to find affected methods: " + error.message;
    }
}
