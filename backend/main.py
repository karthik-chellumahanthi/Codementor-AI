import os
import json
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import List

from langchain_community.vectorstores import Chroma
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_core.prompts import PromptTemplate
from langchain_community.chat_models import ChatOllama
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

class ChatRequest(BaseModel):
    query: str
    history: List[ChatMessage] = []

print("Initializing local embeddings for retrieval...")
embeddings = HuggingFaceEmbeddings(model_name="BAAI/bge-small-en-v1.5")
vectorstore = Chroma(persist_directory="./chroma_db", embedding_function=embeddings)
retriever = vectorstore.as_retriever(search_kwargs={"k": 4})

# --- Heuristic Router Logic (0 API Cost) ---
def get_prompt_template(query: str) -> str:
    query_lower = query.lower()
    
    if "error" in query_lower or "bug" in query_lower or "fix" in query_lower:
        return """You are an elite Python/Java debugger.
Use the following official documentation to identify the bug and provide the fixed code.
Do not hallucinate. If the answer is not in the context, say "I don't have information on that in my knowledge base."

Context:
{context}

User's Query:
{question}

Response Format:
1. **Diagnosis:** Explain the bug.
2. **Fix:** Provide the corrected code.
"""
    elif "generate" in query_lower or "write" in query_lower or "create" in query_lower:
        return """You are a senior Software Engineer.
Write clean, production-ready Python or Java code based on the documentation below.
Do not hallucinate.

Context:
{context}

User's Request:
{question}
"""
    else:
        return """You are an AI Programming Mentor for Python and Java.
Explain the concepts clearly using the provided official documentation.
Do not hallucinate.

Context:
{context}

User's Question:
{question}
"""

def get_next_llm():
    # Utilizing local Ollama instance (no API keys required)
    return ChatOllama(
        model="llama3",  # Assuming user pulled llama3 in Ollama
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

@app.post("/api/chat")
async def chat(request: ChatRequest):
    try:
        # 1. Retrieve docs from local ChromaDB
        docs = retriever.invoke(request.query)
        context = format_docs(docs)
        citations = extract_citations(docs)
        
        # 2. Select prompt based on heuristic router
        template = get_prompt_template(request.query)
        prompt = PromptTemplate.from_template(template)
        
        # 3. Initialize LLM
        llm = get_next_llm()
        
        # 4. Generate response
        chain = prompt | llm | StrOutputParser()

        async def generate():
            # Send citations first as a special event
            yield f"data: {json.dumps({'citations': citations})}\n\n"
            
            # Stream response chunks
            async for chunk in chain.astream({"context": context, "question": request.query}):
                yield f"data: {json.dumps({'chunk': chunk})}\n\n"
                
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
