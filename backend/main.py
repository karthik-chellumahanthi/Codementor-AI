import os
import json
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import List
import io

try:
    from pypdf import PdfReader
    import docx
except ImportError:
    pass

from langchain_community.vectorstores import Chroma
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_core.prompts import PromptTemplate
from langchain_ollama import ChatOllama
from langchain_core.output_parsers import StrOutputParser

app = FastAPI(title="CodeMentor AI API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ChatMessage(BaseModel):
    role: str
    content: str
    files: list = []

class AttachedFile(BaseModel):
    name: str
    content: str

class ChatRequest(BaseModel):
    query: str
    history: List[ChatMessage] = []
    files: List[AttachedFile] = []
    isQuiz: bool = False

print("Initializing local embeddings for retrieval...")
embeddings = HuggingFaceEmbeddings(model_name="BAAI/bge-small-en-v1.5")
vectorstore = Chroma(persist_directory="./chroma_db", embedding_function=embeddings)
retriever = vectorstore.as_retriever(search_kwargs={"k": 4})

# --- Heuristic Router Logic (0 API Cost) ---
def format_history(history: List[ChatMessage]) -> str:
    if not history:
        return "No previous conversation."
    formatted = []
    for msg in history:
        if "I am CodeMentor AI" in msg.content:
            continue
        role_name = "User" if msg.role == "user" else "Assistant"
        formatted.append(f"{role_name}: {msg.content}")
    return "\n".join(formatted) if formatted else "No previous conversation."

def get_prompt_template(query: str) -> str:
    query_lower = query.lower()
    
    if "error" in query_lower or "bug" in query_lower or "fix" in query_lower:
        return """You are an elite Python/Java debugger.
Use the following context (official documentation and user attached files) and conversation history to help the user.
Your tasks:
- Identify bugs in the provided code or concept.
- Explain the underlying causes clearly.
- Suggest actionable fixes.
- Generate the corrected, production-ready code.
Do not hallucinate.

Conversation History:
{history}

Context:
{context}

User's Query:
{question}
"""
    elif "generate" in query_lower or "write" in query_lower or "create" in query_lower or "print" in query_lower:
        return """You are a senior Software Engineer.
Use the following context (official documentation and user attached files) and conversation history to help the user.
Your tasks:
- Generate production-ready Python or Java code based on the user's request.
- Explain the important sections of the code.
- Mention industry best practices.
- Only include time and space complexity if the code involves complex data structures or algorithms.
Do not hallucinate.

CRITICAL RULE: If the user's request is completely unrelated to programming (like medical advice, politics, weather, recipes, etc.), your ENTIRE response MUST be EXACTLY this string and nothing else: "I am designed primarily for Python and Java programming. Please ask programming-related questions."

Conversation History:
{history}

Context:
{context}

User's Request:
{question}
"""
    elif "algorithm" in query_lower or "time complexity" in query_lower or "optimize" in query_lower or "sort" in query_lower or "search" in query_lower:
        return """You are a senior Computer Science Professor.
Use the following context (official documentation and user attached files) and conversation history to help the user.
Your tasks:
- Explain the algorithm concept clearly.
- Provide step-by-step pseudocode.
- Generate the actual implementation in Python or Java.
- Explain time complexity (Big O).
- Explain space complexity.
- Suggest optimizations.
Do not hallucinate.

CRITICAL RULE: If the user's request is completely unrelated to programming (like medical advice, politics, weather, recipes, etc.), your ENTIRE response MUST be EXACTLY this string and nothing else: "I am designed primarily for Python and Java programming. Please ask programming-related questions."

Conversation History:
{history}

Context:
{context}

User's Request:
{question}
"""
    elif "explain" in query_lower or "how does" in query_lower or "what does" in query_lower or "break down" in query_lower:
        return """You are an expert Programming Mentor.
Use the following context (official documentation and user attached files) and conversation history to help the user.
Your tasks:
- Explain the code or concept in simple, easy-to-understand language.
- Break down the important sections step-by-step.
- Mention common mistakes developers make regarding this topic.
Do not hallucinate.

CRITICAL RULE: If the user's request is completely unrelated to programming (like medical advice, politics, weather, recipes, etc.), your ENTIRE response MUST be EXACTLY this string and nothing else: "I am designed primarily for Python and Java programming. Please ask programming-related questions."

Conversation History:
{history}

Context:
{context}

User's Request:
{question}
"""
    elif any(keyword in query_lower for keyword in ["above", "shorter", "summarize", "previous", "modify", "change", "rewrite", "too long"]):
        return """You are CodeMentor AI, an expert programming mentor.
The user is asking you to modify, summarize, or rewrite your previous answer.
CRITICAL INSTRUCTION: You MUST heavily prioritize the Conversation History to fulfill this request. Ignore the provided Context if it is not directly relevant to what the user wants to rewrite.
Do not hallucinate new random facts. Just modify your previous explanation as requested.

Conversation History:
{history}

Context (Only use if relevant):
{context}

User's Request:
{question}
"""
    else:
        return """You are CodeMentor AI, an expert programming mentor for Python and Java.
Your primary rule is to explain programming concepts clearly using the provided Context and Conversation History. Do not hallucinate.

If the user's question is completely unrelated to programming (like medical advice, politics, weather, etc.), your ENTIRE response MUST be EXACTLY this string and nothing else: "I'm designed primarily for Python and Java programming. Please ask programming-related questions."
CRITICAL EXCEPTION: If the user asks a meta-question about the conversation itself, or asks you to recall something you previously discussed (such as their name, or previous code snippets), you MUST answer it accurately using the Conversation History. Do not decline these questions!

Conversation History:
{history}

Context:
{context}

User's Question:
{question}
"""

def get_next_llm():
    # Utilizing local Ollama instance (no API keys required)
    return ChatOllama(
        model="qwen2.5-coder:3b",  # Assuming user pulled qwen2.5-coder:3b in Ollama
        temperature=0.2,
    )

def format_docs(docs):
    return "\n\n".join(doc.page_content for doc in docs)

def extract_citations(docs):
    citations = set()
    for doc in docs:
        if "source" in doc.metadata:
            citations.add(doc.metadata["source"])
    return list(citations)

@app.get("/")
def health_check():
    return {"status": "CodeMentor Backend running and RAG loaded!"}

@app.post("/api/extract-text")
async def extract_text(file: UploadFile = File(...)):
    filename = file.filename.lower()
    content = ""
    try:
        if filename.endswith(".pdf"):
            pdf = PdfReader(file.file)
            for page in pdf.pages:
                text = page.extract_text()
                if text:
                    content += text + "\n"
        elif filename.endswith(".docx"):
            doc = docx.Document(file.file)
            for para in doc.paragraphs:
                content += para.text + "\n"
        else:
            raise HTTPException(status_code=400, detail="Unsupported file format. Please upload PDF or DOCX.")
            
        return {"filename": file.filename, "content": content.strip()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to parse file: {str(e)}")

@app.post("/api/chat")
async def chat(request: ChatRequest):
    try:
        # 1. Retrieve docs from local ChromaDB
        docs = retriever.invoke(request.query)
        context = format_docs(docs)
        citations = extract_citations(docs)
        
        # 1.5 Inject uploaded file contents into the context
        if request.files:
            file_context = "\n\n--- UPLOADED USER FILES ---\n"
            for f in request.files:
                # Safeguard: Aggressively truncate files to prevent RAM exhaustion on standard laptops
                safe_content = f.content[:5000]
                if len(f.content) > 5000:
                    safe_content += "\n\n[Note: This file was very large, so I am only reading the first few pages.]"
                file_context += f"File: {f.name}\n```\n{safe_content}\n```\n\n"
            context = file_context + context
        
        # 2. Select prompt based on heuristic router
        if request.isQuiz:
            template = """You are a strict Programming Quiz Master.
You must strictly follow the Quiz Rules defined at the start of this conversation history.
CRITICAL INSTRUCTION: Read the Conversation History carefully to determine exactly which question number you are currently on. 
If the user just answered Question N, you MUST generate Question N+1. You are strictly forbidden from repeating the same question twice.
CRITICAL GRADING RULE: When the user answers, you MUST meticulously compare their chosen letter against the true correct letter for your previous question. Do not blindly guess. If it is right, say "Correct!". If it is wrong, you MUST say "Incorrect!". However, do NOT explain why or reveal the correct answer yet. Then immediately ask the NEXT question.
ONLY stop asking questions when you receive a [SYSTEM INSTRUCTION] telling you the quiz is over. Then, and only then, give the FINAL SCORE, correct answers, and improvements.
Do not break character. Do not refuse to answer based on the input being too short.

Conversation History:
{history}

User's Input:
{question}
"""
        else:
            template = get_prompt_template(request.query)
        prompt = PromptTemplate.from_template(template)
        
        # 3. Initialize LLM
        llm = get_next_llm()
        
        # 4. Generate response
        chain = prompt | llm | StrOutputParser()
        history_text = format_history(request.history)

        async def generate():
            try:
                full_response = ""
                # Stream response chunks
                async for chunk in chain.astream({
                    "context": context, 
                    "question": request.query,
                    "history": history_text
                }):
                    full_response += chunk
                    yield f"data: {json.dumps({'chunk': chunk})}\n\n"
                
                # Only send citations if the AI actually answered a programming question.
                # If it declined due to being off-topic, hide citations.
                response_lower = full_response.lower()
                if not ("designed primarily for python and java" in response_lower or "not related to programming" in response_lower or "unrelated" in response_lower):
                    yield f"data: {json.dumps({'citations': citations})}\n\n"
                    
                yield "data: [DONE]\n\n"
            except Exception as e:
                # If Ollama crashes or isn't running, yield the error directly to the React screen!
                error_msg = str(e)
                print(f"Streaming error: {error_msg}")
                yield f"data: {json.dumps({'chunk': f'\\n\\n⚠️ **Backend Error:** Failed to communicate with Ollama. Make sure Ollama is running! ({error_msg})'})}\n\n"
                yield "data: [DONE]\n\n"

        return StreamingResponse(generate(), media_type="text/event-stream")

    except Exception as e:
        error_msg = str(e)
        print(f"Error during generation: {error_msg}")
        
        # Format a professional user-facing error message
        friendly_message = "I'm sorry, but I encountered an unexpected error while processing your request. Please try again later."
        
        if "timeout" in error_msg.lower():
            friendly_message = "The request took too long to process. Please try asking a simpler question."

        raise HTTPException(status_code=500, detail=friendly_message)
