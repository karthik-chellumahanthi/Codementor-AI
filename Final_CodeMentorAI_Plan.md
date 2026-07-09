# CodeMentor AI
## Python & Java Intelligent Programming Mentor

## 1. Project Goal
Build a production-ready AI Programming Mentor focused on **Python** and **Java** using **Retrieval-Augmented Generation (RAG)** over official documentation to provide accurate, grounded answers. The architecture is explicitly designed to be **100% Local and Offline**, eliminating all API costs and limits by running both the embeddings and the LLM directly on local hardware.

---

## 2. Domain & Core Capabilities
**Domain:** Programming & Software Development
**Supported Languages:** Python, Java

**Core Capabilities:**
- Explain code & algorithms
- Generate code & unit tests
- Debug errors
- Improve existing code
- Calculate time/space complexity
- Recommend best practices

*(Note: Interview prep has been explicitly excluded to maintain a strict focus on practical programming assistance).*

---

## 3. Technology Stack & Inference Optimization Strategy
### Stack
- **Frontend:** React (Vite), Tailwind CSS, React Markdown, React Syntax Highlighter
- **Backend:** FastAPI (Stateless design)
- **RAG Framework:** LangChain
- **AI/LLM:** Meta Llama 3 (8B) running locally via **Ollama** (No API keys required)
- **Embeddings:** BAAI/bge-small-en-v1.5 (Running locally via HuggingFace)
- **Vector Database:** ChromaDB (Local SQLite)

### Inference Optimization Strategy (Saving Local Compute)
To prevent overloading your local CPU/GPU:
1. **Local Embeddings:** Vectorization happens on a lightweight, optimized model.
2. **Heuristic Routing:** Instead of using the LLM to detect the question type, the backend uses lightweight Python keyword matching (e.g., `if "error" in query -> use Debug Prompt`). This saves 1 entire heavy inference cycle per user message.
3. **Master System Prompt:** If heuristic routing fails, a single robust system prompt handles the fallback, ensuring a maximum of **1 inference pass per turn**.

---

## 4. Knowledge Base (Targeted Scoping)
To prevent memory bloat and long scraping times, we limit depth to core modules.
*Scraping Tools:* LangChain `ReadTheDocsLoader` (for Python Sphinx docs) and `RecursiveUrlLoader` + `html2text` (for Java Javadocs).

**Python Core:**
- Built-in Functions & Types
- `collections`, `functools`, `itertools`, `typing`, `os`, `sys`, `json`, `re`

**Java Core:**
- `java.lang`, `java.util`, `java.io`
- Collections Framework, Streams API, Generics, Exception Handling

---

## 5. System Architecture

```text
                React + Tailwind UI
                       │ (Passes Query + Recent Chat History)
                  FastAPI Backend
                       │
       ┌───────────────┴───────────────┐
       ▼                               ▼
Heuristic Router (Regex/Keywords)  Prompt Builder
 (Zero Compute Cost)                   │
       └───────────────┬───────────────┘
                       ▼
                ChromaDB Retrieval
                       │
                 Local Embeddings
                       │
            Top Relevant Documentation
                       │
                 Ollama (Llama 3)
              (100% Local Inference)
                       │
         Streaming Response (SSE) + Citations
                       │
                 React Chat UI
```

---

## 6. Implementation Phases

### Phase 1 (Must Have)
- React + Tailwind UI
- FastAPI Backend 
- Web Scraping via LangChain Loaders
- ChromaDB + Local Embeddings setup
- RAG Pipeline integration with Ollama
- **Streaming Responses (SSE)** *(Moved to Phase 1 for critical UX improvement)*
- Markdown Rendering & Syntax Highlighting
- Source Citations

### Phase 2 (High Value & Polish)
- Conversation Memory (Passed from Frontend state to Backend)
- Automated Evaluation Script (Testing accuracy)
- "Thinking..." UI Indicator
- Graceful "No Information Found" responses to prevent hallucination

---

## 7. Five-Day Roadmap

### Day 1: Infrastructure & Knowledge Base
- Setup React + FastAPI skeletons.
- Implement LangChain Document Loaders to scrape Python/Java core docs (depth limited).
- Chunk text, generate local embeddings, and populate ChromaDB.

### Day 2: RAG Pipeline & LLM Integration
- Build the RAG retrieval chain in FastAPI.
- Integrate Ollama for local Llama 3 inference.
- Write strict prompt templates and the keyword heuristic router.
- Test retrieval quality and latency.

### Day 3: Frontend Interface & Streaming
- Build the Chat UI (React, Tailwind).
- Implement Server-Sent Events (SSE) in FastAPI and React to stream local Llama 3 responses chunk-by-chunk.
- Add Markdown parsing and code syntax highlighting.

### Day 4: Memory, Citations & Evaluation
- Implement frontend state for conversation history (pass last 4 messages to backend).
- Ensure the backend attaches source citations (URLs) to the end of responses.
- Write `eval.py` to test 10 hard coding questions and auto-grade the bot's accuracy.

### Day 5: Deliverables & Final Polish
- UI Polish (Thinking indicators, graceful error handling).
- Write an extensive `README.md` (Detailing the 100% local architecture, local embedding choice, and inference optimization strategies).
- Record Demo Video.
- Final Testing and GitHub push.

---

## 8. Deliverables
- GitHub Repository (Source Code + README)
- Architecture Diagram
- Demo Video (YouTube)
- `eval.py` (Evaluation Script)
