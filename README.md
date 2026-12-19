# 🤖 CodeMentor AI

![Version](https://img.shields.io/badge/version-1.0-blue.svg)
![React](https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB)
![FastAPI](https://img.shields.io/badge/FastAPI-005571?style=flat&logo=fastapi)
![LangChain](https://img.shields.io/badge/LangChain-1C3C3C?style=flat)
![Ollama](https://img.shields.io/badge/Ollama-Qwen_2.5_Coder-black)

CodeMentor AI is a **100% offline, privacy-first, local coding assistant** specifically tailored for Python and Java development. Built to mimic the premium user experience of ChatGPT, it leverages local Qwen 2.5 Coder inference via Ollama alongside a custom Retrieval-Augmented Generation (RAG) pipeline to provide accurate, context-aware programming mentorship without ever sending data to the cloud.

---

## 🏗️ Core Architecture
*   **Frontend Environment:** React + Vite
*   **Styling Engine:** Tailwind CSS
*   **Backend Framework:** FastAPI (Python)
*   **AI Orchestration:** LangChain
*   **Vector Database:** ChromaDB
*   **Local LLM Engine:** Ollama (Qwen 2.5 Coder)
*   **Streaming Protocol:** Server-Sent Events (SSE)

---

## ✨ Key Features (Frontend & UX)
The interface was built to pass as a commercial, Silicon Valley-grade product. 
*   **Responsive ChatGPT-like UI:** A clean, modern interface that supports both full-desktop viewing and an overlay mobile drawer (hamburger menu).
*   **State-of-the-Art Theming:** A persistent Light/Dark mode toggle that dynamically updates everything, including the Markdown code-block syntax highlighting (`vscDarkPlus` to `vs`).
*   **Conversational Management:** 
    *   Persistent local storage memory.
    *   Ability to rename specific chats or delete them with safety confirmation prompts.
    *   "Clear All" guest account functionality.
*   **Advanced Chat Interactions:**
    *   **Voice Dictation (Mic):** Uses the browser's native Web Speech API for seamless voice-to-text dictation directly into the chat input.
    *   **Auto-Resizing Input:** Textarea dynamically grows to accommodate large blocks of pasted code.
    *   **Smart Auto-Scroll:** Intelligent scrolling that auto-follows generating text, but safely pauses if the user manually scrolls up to read earlier text.
    *   **Floating Jump Arrow:** A quick-action button to snap back to the latest message.
    *   **Export Chat:** A 1-click button to download the entire conversation history as a formatted `.md` Markdown file.
    *   **Copy Notifications:** Visual "Toast" checkmarks when copying code blocks or full answers.
*   **Interactive Practice Quiz Module:**
    *   A dedicated testing mode where users select a Language (Python/Java), Format (Multiple Choice/Code Writing), and Difficulty Level (1-5).
    *   The frontend dynamically tracks the user's progress and secretly injects system instructions when the quiz concludes to mathematically guarantee the AI generates an accurate Final Score and improvement report.

---

## 🧠 Key Features (Backend & AI)
*   **100% Local Inference:** Absolute privacy. Zero API keys, zero cloud processing.
*   **Heuristic Intent Router:** The AI analyzes questions and routes them intelligently using strict prompt-engineering. 
    *   **Off-topic Guardrails:** If the user asks for small talk or non-programming information (weather, recipes, politics), it dynamically restricts output.
    *   **Refinement Priorities:** If the user asks to "summarize" or "shorten" a previous answer, the router dynamically disables RAG context injection and heavily prioritizes the Conversation History to prevent hallucination.
*   **Extended Conversational Memory:** The backend retrieves the last 14 messages (7 conversational turns) to inject deep contextual awareness, allowing the AI to recall variables, names, and previous code blocks seamlessly.
*   **Dynamic Source Citations:** When querying the ChromaDB Python/Java documentation, the LLM attaches reference links to its answers. The backend intelligently hides these citations if the query is conversational (e.g., "What is my name?").
*   **Asynchronous Streaming:** Utilizing Server-Sent Events, the LLM streams tokens to the frontend in real-time, completely avoiding HTTP timeout errors for long code generations.
*   **Graceful Cancellation:** The backend fully supports `AbortController` signals to stop heavy GPU processing instantly if the user clicks "Stop Generating".
*   **Failsafe Recovery:** If a user restarts the app or changes chats mid-generation, the system automatically detects abandoned tasks and resolves their states so the UI doesn't break.

---

## 🚀 Quick Start / Installation

Because this project runs locally, you will need a capable machine with Ollama installed.

**1. Prerequisites**
*   Install [Ollama](https://ollama.com/) and pull the Qwen 2.5 Coder model: `ollama run qwen2.5-coder`
*   Node.js (for the React frontend)
*   Python 3.9+ (for the FastAPI backend)

**2. Backend Setup & RAG Database Generation**
Since the vector database is intentionally excluded from version control to save space, you must generate it on your first run.
```bash
cd backend
python -m venv venv
source venv/Scripts/activate  # Or venv/bin/activate on Mac/Linux
pip install -r requirements.txt

# Run the scraper to populate the local ChromaDB with Python/Java docs
python scraper.py 

# Start the FastAPI server
uvicorn main:app --reload
```

**3. Frontend Setup**
```bash
cd frontend
npm install
npm run dev
```

Visit `http://localhost:5173` in your browser!

---

## ⚠️ Known Limitations & Constraints
While highly capable, the application has intentional physical and architectural limits:
1.  **Hardware Dependency:** Because the LLM runs locally, generation speed and maximum token context size are entirely bottlenecked by the host machine's RAM, GPU, and CPU.
2.  **Context Window Limits:** The conversation memory is hard-capped at the last 14 messages to prevent token overflow and crashing.
3.  **Knowledge Cutoff & Scope:** The RAG database is limited strictly to the documents currently embedded in the local ChromaDB vector store.
4.  **No Cloud Sync:** Because chats are stored in browser `localStorage`, conversations cannot be synced across multiple devices or different browsers.

---

## 🔮 Future Expansion Possibilities
*   **Multiple LLM Support:** Adding a dropdown menu to let the user switch between Llama 3, Mistral, or CodeLlama on the fly.
*   **Web Search Fallback:** Giving the LangChain agent the ability to use a DuckDuckGo search tool if the local ChromaDB doesn't have the answer.
*   **User Accounts:** Implementing a lightweight local SQLite database to allow multiple distinct user profiles on the same machine.
