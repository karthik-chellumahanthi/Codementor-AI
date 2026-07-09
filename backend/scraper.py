import os
from langchain_community.document_loaders import WebBaseLoader, RecursiveUrlLoader
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import Chroma
from langchain_text_splitters import RecursiveCharacterTextSplitter
from bs4 import BeautifulSoup

# Setup local embeddings
print("Loading Embedding Model (this might take a minute on first run)...")
embeddings = HuggingFaceEmbeddings(model_name="BAAI/bge-small-en-v1.5")

# Initialize ChromaDB
persist_directory = "./chroma_db"
vectorstore = Chroma(embedding_function=embeddings, persist_directory=persist_directory)

def bs4_extractor(html: str) -> str:
    soup = BeautifulSoup(html, "lxml")
    return soup.get_text(separator=" ", strip=True)

def scrape_and_store():
    python_urls = [
        "https://docs.python.org/3/library/collections.html",
        "https://docs.python.org/3/library/itertools.html",
        "https://docs.python.org/3/library/functools.html",
        "https://docs.python.org/3/library/stdtypes.html",
        "https://docs.python.org/3/library/functions.html",
        "https://docs.python.org/3/library/json.html",
        "https://docs.python.org/3/library/typing.html",
        "https://peps.python.org/pep-0008/"
    ]
    
    print("Scraping Python Docs...")
    python_docs = []
    for url in python_urls:
        print(f"Loading {url}...")
        loader = WebBaseLoader(url)
        python_docs.extend(loader.load())
        
    java_urls = [
        "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/package-summary.html",
        "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/stream/package-summary.html",
        "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Collections.html",
        "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Exception.html"
    ]
    
    print("Scraping Java Docs...")
    java_docs = []
    for url in java_urls:
        print(f"Loading {url}...")
        loader = WebBaseLoader(url)
        java_docs.extend(loader.load())
    
    all_docs = python_docs + java_docs
    
    print(f"Loaded {len(all_docs)} pages in total. Chunking text...")
    text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200)
    splits = text_splitter.split_documents(all_docs)
    
    print(f"Generated {len(splits)} text chunks. Saving to ChromaDB...")
    vectorstore.add_documents(documents=splits)
    print(f"Successfully saved embeddings to {persist_directory}!")

if __name__ == "__main__":
    scrape_and_store()
