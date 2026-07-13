import { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus, vs } from 'react-syntax-highlighter/dist/esm/styles/prism';

const SUGGESTED_PROMPTS = [
  { title: "Explain Python Generators", subtitle: "Understand yield and memory efficiency" },
  { title: "Java Streams API", subtitle: "How to filter and map collections" },
  { title: "Reverse a Linked List in Python", subtitle: "Write a classic algorithm" },
  { title: "Debug a Java Exception", subtitle: "Fix a tricky NullPointerException" }
];

const CodeBlock = ({ node, inline, className, children, isDark, ...props }) => {
  const match = /language-(\w+)/.exec(className || '');
  const [copied, setCopied] = useState(false);
  
  const handleCopy = () => {
    navigator.clipboard.writeText(String(children).replace(/\n$/, ''));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return !inline && match ? (
    <div className={`relative group my-4 rounded-md overflow-hidden shadow-sm border ${isDark ? 'bg-[#1E1E1E] border-gray-700' : 'bg-[#f8f9fa] border-gray-300'}`}>
      <div className={`flex justify-between items-center px-4 py-1.5 text-xs border-b ${isDark ? 'bg-gray-800 text-gray-400 border-gray-700' : 'bg-gray-100 text-gray-500 border-gray-300'}`}>
        <span className="font-mono">{match[1]}</span>
        <button onClick={handleCopy} className={`transition-colors flex items-center space-x-1 ${isDark ? 'hover:text-white' : 'hover:text-gray-900'}`}>
          {copied ? (
            <span className="text-green-500 font-medium">✓ Copied</span>
          ) : (
            <>
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" />
              </svg>
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <SyntaxHighlighter
        {...props}
        children={String(children).replace(/\n$/, '')}
        style={isDark ? vscDarkPlus : vs}
        language={match[1]}
        PreTag="div"
        customStyle={{ margin: 0, background: 'transparent' }}
      />
    </div>
  ) : (
    <code {...props} className={`${isDark ? 'bg-gray-700 text-blue-300' : 'bg-gray-200 text-blue-700'} px-1.5 py-0.5 rounded text-sm`}>
      {children}
    </code>
  );
};

const WELCOME_MSG = { 
  role: 'assistant', 
  content: 'Hello! I am CodeMentor AI, your 100% Local Python and Java expert. How can I help you today?', 
  citations: [], 
  isDone: true,
  isWelcome: true 
};

export default function App() {
  const [chats, setChats] = useState(() => {
    const saved = localStorage.getItem('codementor_chats');
    if (!saved) return [];
    
    const parsed = JSON.parse(saved);
    return parsed.map(chat => {
      const safeMessages = chat.messages.map((msg, idx) => {
        if (idx === chat.messages.length - 1 && msg.role === 'assistant' && !msg.isDone) {
          return { ...msg, isDone: true, isCancelled: true, content: msg.content + '\n\n*(Generation interrupted)*' };
        }
        return msg;
      });
      return { ...chat, messages: safeMessages };
    });
  });
  const [currentChatId, setCurrentChatId] = useState(null);

  const [messages, setMessages] = useState([WELCOME_MSG]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [abortController, setAbortController] = useState(null);
  const [isAutoScroll, setIsAutoScroll] = useState(true);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [copiedTextIndex, setCopiedTextIndex] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  
  const [attachedFiles, setAttachedFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  // Quiz State
  const [isConfiguringQuiz, setIsConfiguringQuiz] = useState(false);
  const [quizLang, setQuizLang] = useState('Python');
  const [quizDiff, setQuizDiff] = useState(3);
  const [quizType, setQuizType] = useState('Multiple Choice');
  
  // Voice Typing State
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);
  
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem('codementor_theme');
    return saved !== null ? JSON.parse(saved) : true;
  });

  const messagesEndRef = useRef(null);
  const chatContainerRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    if (currentChatId) {
      setChats(prev => prev.map(chat => 
        chat.id === currentChatId ? { ...chat, messages } : chat
      ));
    }
  }, [messages, currentChatId]);

  useEffect(() => {
    localStorage.setItem('codementor_chats', JSON.stringify(chats));
  }, [chats]);

  useEffect(() => {
    localStorage.setItem('codementor_theme', JSON.stringify(isDark));
  }, [isDark]);

  const handleScroll = () => {
    if (!chatContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = chatContainerRef.current;
    const distanceToBottom = scrollHeight - scrollTop - clientHeight;
    setIsAutoScroll(distanceToBottom < 50);
    setShowScrollButton(distanceToBottom > 200);
  };

  useEffect(() => {
    if (isAutoScroll) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }
  }, [messages, isAutoScroll]);

  const handleCopyMessage = (content, index) => {
    navigator.clipboard.writeText(content);
    setCopiedTextIndex(index);
    setTimeout(() => setCopiedTextIndex(null), 2000);
  };

  const handleStop = () => {
    if (abortController) {
      abortController.abort();
    }
  };

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Voice input is not supported in this browser. Please use Chrome or Edge.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognitionRef.current = recognition;

    let finalTranscript = '';
    
    recognition.onresult = (event) => {
      let interimTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        } else {
          interimTranscript += event.results[i][0].transcript;
        }
      }
      
      setInput(finalTranscript + (interimTranscript ? ' ' + interimTranscript : ''));
    };

    recognition.onerror = (event) => {
      console.error("Speech recognition error:", event.error);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
    setIsListening(true);
  };

  const handleExportChat = () => {
    if (messages.length <= 1) return;
    
    let content = "# CodeMentor AI Chat Export\n\n";
    messages.forEach(msg => {
      if (msg.isWelcome) return;
      const role = msg.role === 'user' ? 'User' : 'CodeMentor AI';
      content += `### ${role}:\n${msg.content}\n\n`;
      if (msg.citations && msg.citations.length > 0) {
        content += `*Sources used:*\n${msg.citations.map(c => `- ${c}`).join('\n')}\n\n`;
      }
      content += `---\n\n`;
    });

    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const title = currentChatId ? chats.find(c => c.id === currentChatId)?.title.replace(/[^a-z0-9]/gi, '_').toLowerCase() || 'chat' : 'chat';
    a.download = `CodeMentor_${title}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleNewChat = () => {
    if (isLoading && abortController) abortController.abort();
    setCurrentChatId(null);
    setMessages([WELCOME_MSG]);
    setIsConfiguringQuiz(false);
    setShowScrollButton(false);
    if (window.innerWidth < 768) setIsSidebarOpen(false);
  };

  const startQuiz = () => {
    setIsConfiguringQuiz(false);
    const quizPrompt = `You are a strict Programming Quiz Master.
We are starting a Quiz.
Language: ${quizLang}
Difficulty Level: ${quizDiff} out of 5
Type: ${quizType}

(IMPORTANT: If Difficulty Level is 1 or 2, you MUST only ask absolute beginner questions like basic loops, conditional statements, variable assignment, and syntax basics. Do not ask advanced concepts.)

RULES FOR YOU:
1. You must ask questions one by one. Do NOT ask multiple questions at once.
2. Start now by asking the FIRST question.
3. Wait for my answer. If it is a Multiple Choice question, format the options as A, B, C, and D. I will respond with the option letter (e.g. "B").
4. CRITICAL GRADING RULE: When I answer, you MUST meticulously compare my chosen letter against the true correct letter for your question. Do not blindly guess. If I am right, say "Correct!". If I am wrong, you MUST say "Incorrect!". However, do NOT explain why or reveal the correct answer yet. Then immediately ask the NEXT question.
5. Track my score carefully.
6. CONTINUE asking questions until I explicitly send a [SYSTEM INSTRUCTION] telling you the quiz is over. ONLY THEN will you give the FINAL SCORE, reveal the correct answers, and provide improvements.
7. Be highly accurate, perfect, and professional.

Ask the first question now.`;

    const userMessage = { role: 'user', content: quizPrompt, files: [], isHidden: true };
    const newChatId = Date.now().toString();
    setCurrentChatId(newChatId);
    
    const newChat = {
      id: newChatId,
      title: `${quizLang} Quiz (Level ${quizDiff})`,
      messages: [userMessage],
      isQuiz: true
    };
    
    setChats(prev => [newChat, ...prev]);
    
    submitQuizPrompt(userMessage, newChatId);
  };

  const submitQuizPrompt = async (userMessage, chatId) => {
    let newMessages = [userMessage, { role: 'assistant', content: '', citations: [], isDone: false }];
    setMessages(newMessages);
    setIsLoading(true);
    setIsAutoScroll(true);

    const controller = new AbortController();
    setAbortController(controller);

    try {
      const response = await fetch('http://127.0.0.1:8000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: userMessage.content,
          history: [],
          files: [],
          isQuiz: true
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error('Failed to connect to the backend.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let done = false;
      let buffer = '';

      while (!done) {
        const { value, done: readerDone } = await reader.read();
        done = readerDone;
        if (value) {
          buffer += decoder.decode(value, { stream: true });
          const blocks = buffer.split('\n\n');
          buffer = blocks.pop();
          
          for (let block of blocks) {
            if (block.startsWith('data: ')) {
              const dataStr = block.slice(6).trim();
              if (dataStr === '[DONE]') {
                setMessages((prev) => {
                  const updated = [...prev];
                  updated[updated.length - 1].isDone = true;
                  return updated;
                });
                done = true;
                break;
              }
              
              try {
                const data = JSON.parse(dataStr);
                setMessages((prev) => {
                  const updated = [...prev];
                  const lastMsg = { ...updated[updated.length - 1] }; // Create a copy to prevent React strict-mode double mutation
                  if (data.chunk) lastMsg.content += data.chunk;
                  if (data.citations) lastMsg.citations = data.citations;
                  updated[updated.length - 1] = lastMsg;
                  return updated;
                });
              } catch (e) {}
            }
          }
        }
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        setMessages(prev => {
          const updated = [...prev];
          const lastMsg = updated[updated.length - 1];
          lastMsg.content = `⚠️ Error: ${error.message}`;
          lastMsg.isDone = true;
          return updated;
        });
      }
    } finally {
      setIsLoading(false);
      setAbortController(null);
    }
  };

  const loadChat = (chatId) => {
    if (isLoading && abortController) abortController.abort();
    const chatToLoad = chats.find(c => c.id === chatId);
    if (chatToLoad) {
      setCurrentChatId(chatId);
      
      const safeMessages = chatToLoad.messages.map((msg, idx) => {
        if (idx === chatToLoad.messages.length - 1 && msg.role === 'assistant' && !msg.isDone) {
          return { ...msg, isDone: true, isCancelled: true, content: msg.content + '\n\n*(Generation interrupted)*' };
        }
        return msg;
      });
      setMessages(safeMessages);
      setShowScrollButton(false);
      if (window.innerWidth < 768) setIsSidebarOpen(false);
    }
  };

  const deleteChat = (chatId) => {
    if (window.confirm('Are you sure you want to delete this chat?')) {
      setChats(prev => prev.filter(c => c.id !== chatId));
      if (currentChatId === chatId) {
        handleNewChat();
      }
    }
  };

  const renameChat = (chatId) => {
    const chatToRename = chats.find(c => c.id === chatId);
    if (!chatToRename) return;
    const newTitle = window.prompt('Enter new chat name:', chatToRename.title);
    if (newTitle && newTitle.trim()) {
      setChats(prev => prev.map(c => c.id === chatId ? { ...c, title: newTitle.trim() } : c));
    }
  };

  const handleInputResize = (e) => {
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 200)}px`;
  };

  const submitMessage = async (text) => {
    if (!text.trim() && attachedFiles.length === 0) return;

    const userMessage = { role: 'user', content: text, files: attachedFiles };
    let newMessages = [...messages, userMessage];

    if (!currentChatId) {
      const newChatId = Date.now().toString();
      setCurrentChatId(newChatId);
      const newChat = {
        id: newChatId,
        title: text.slice(0, 30) + (text.length > 30 ? '...' : (text.trim() ? '' : 'File Upload')),
        messages: newMessages
      };
      setChats((prev) => [newChat, ...prev]);
    }

    // Add empty assistant message immediately to trigger loading animation
    newMessages = [
      ...newMessages,
      { role: 'assistant', content: '', citations: [], isDone: false }
    ];
    setMessages(newMessages);
    setInput('');
    setAttachedFiles([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = '52px';
    }
    setIsLoading(true);
    setIsAutoScroll(true);

    const controller = new AbortController();
    setAbortController(controller);

    try {
      // Exclude the newly added empty assistant message from history
      const historyToSend = newMessages.slice(0, -1).slice(-14);
      
      const isQuizMode = currentChatId ? (chats.find(c => c.id === currentChatId)?.isQuiz || false) : false;
      let finalQuery = userMessage.content || "(Sent files)";
      
      if (isQuizMode) {
        const userAnswersCount = historyToSend.filter(m => m.role === 'user' && !m.isHidden).length;
        if (userAnswersCount === 5) {
          finalQuery += "\n\n[SYSTEM INSTRUCTION: THIS IS THE USER'S 5TH AND FINAL ANSWER. DO NOT ASK ANY MORE QUESTIONS. YOU MUST NOW GIVE THE FINAL SCORE OUT OF 5, REVEAL CORRECT ANSWERS, AND PROVIDE IMPROVEMENTS.]";
        } else if (userAnswersCount > 5) {
          finalQuery += "\n\n[SYSTEM INSTRUCTION: THE QUIZ IS OVER. DO NOT ASK MORE QUESTIONS. PROVIDE A CLOSING STATEMENT.]";
        }
      }

      const response = await fetch('http://127.0.0.1:8000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: finalQuery,
          history: historyToSend,
          files: attachedFiles,
          isQuiz: isQuizMode
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(errorData?.detail || 'Failed to connect to the backend.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let done = false;
      let buffer = '';

      while (!done) {
        const { value, done: readerDone } = await reader.read();
        done = readerDone;
        if (value) {
          buffer += decoder.decode(value, { stream: true });
          const blocks = buffer.split('\n\n');
          buffer = blocks.pop();
          
          for (let block of blocks) {
            if (block.startsWith('data: ')) {
              const dataStr = block.slice(6).trim();
              if (dataStr === '[DONE]') {
                setMessages((prev) => {
                  const updated = [...prev];
                  updated[updated.length - 1].isDone = true;
                  return updated;
                });
                done = true;
                break;
              }
              
              try {
                const data = JSON.parse(dataStr);
                
                setMessages((prev) => {
                  const updated = [...prev];
                  const lastIndex = updated.length - 1;
                  const updatedMessage = { ...updated[lastIndex] };
                  
                  if (data.citations) {
                    updatedMessage.citations = data.citations;
                  }
                  if (data.chunk) {
                    setIsLoading(false);
                    updatedMessage.content += data.chunk;
                  }
                  
                  updated[lastIndex] = updatedMessage;
                  return updated;
                });
              } catch (err) {
                console.error("Error parsing stream data", err);
              }
            }
          }
        }
      }

    } catch (error) {
      if (error.name === 'AbortError') {
        setMessages((prev) => {
          const updated = [...prev];
          const lastMsg = updated[updated.length - 1];
          if (lastMsg.role === 'assistant' && !lastMsg.isDone) {
            lastMsg.content += '\n\n*(Generation cancelled by user)*';
            lastMsg.isDone = true;
            lastMsg.isCancelled = true;
          }
          return updated;
        });
      } else {
        setMessages((prev) => {
          const updated = [...prev];
          const lastMsg = updated[updated.length - 1];
          if (lastMsg.role === 'assistant' && !lastMsg.isDone) {
            lastMsg.content = `⚠️ Error: ${error.message}`;
            lastMsg.isDone = true;
          } else {
            updated.push({ role: 'assistant', content: `⚠️ Error: ${error.message}`, citations: [], isDone: true });
          }
          return updated;
        });
      }
      setIsLoading(false);
    } finally {
      setAbortController(null);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isLoading && !abortController) {
        submitMessage(input);
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitMessage(input);
  };

  const handleFileAttach = async (e) => {
    const files = Array.from(e.target.files);
    for (const file of files) {
      if (file.size > 5000000) {
        alert(`File ${file.name} is too large. Max size is 5MB.`);
        continue;
      }
      
      const ext = file.name.split('.').pop().toLowerCase();
      
      if (ext === 'pdf' || ext === 'docx') {
        const formData = new FormData();
        formData.append('file', file);
        try {
          const res = await fetch('http://127.0.0.1:8000/api/extract-text', {
            method: 'POST',
            body: formData
          });
          if (!res.ok) throw new Error('Extraction failed');
          const data = await res.json();
          setAttachedFiles(prev => [...prev, { name: data.filename, content: data.content }]);
        } catch (err) {
          alert(`Failed to extract text from ${file.name}`);
        }
      } else {
        const reader = new FileReader();
        reader.onload = (event) => {
          setAttachedFiles(prev => [...prev, { name: file.name, content: event.target.result }]);
        };
        reader.readAsText(file);
      }
    }
    e.target.value = null;
  };

  const removeFile = (index) => {
    setAttachedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleDragOver = (e) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = () => { setIsDragging(false); };
  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileAttach({ target: { files: e.dataTransfer.files, value: null } });
    }
  };

  return (
    <div className={`flex h-screen font-sans overflow-hidden transition-colors duration-300 ${isDark ? 'bg-gray-900 text-gray-100' : 'bg-gray-50 text-gray-900'}`}>
      
      {/* Sidebar Overlay for Mobile */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 md:hidden backdrop-blur-sm animate-fade-in" 
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`fixed md:relative flex-shrink-0 inset-y-0 left-0 z-50 w-64 border-r flex flex-col transition-all duration-300 ${
        isSidebarOpen ? 'translate-x-0 ml-0' : '-translate-x-full md:translate-x-0 md:-ml-64'
      } ${isDark ? 'bg-gray-950 border-gray-800' : 'bg-white border-gray-200'}`}>
        
        <div className={`p-3 border-b flex items-center justify-between ${isDark ? 'border-gray-800' : 'border-gray-200'}`}>
          <button 
            onClick={handleNewChat}
            className={`flex-1 flex items-center space-x-2 rounded-lg p-2.5 text-sm transition-colors shadow-sm font-medium ${isDark ? 'bg-gray-800 hover:bg-gray-700 text-gray-200' : 'bg-white hover:bg-gray-50 border border-gray-200 text-gray-700'}`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            <span>New Chat</span>
          </button>
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className={`ml-2 p-2 rounded-lg transition-colors ${isDark ? 'hover:bg-gray-800 text-gray-400' : 'hover:bg-gray-100 text-gray-600'}`}
            title="Close Sidebar"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 hidden md:block">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25H12" />
            </svg>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 md:hidden">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Quiz Button */}
        <div className={`p-3 border-b ${isDark ? 'border-gray-800' : 'border-gray-200'}`}>
          <button 
            onClick={() => { setIsConfiguringQuiz(true); setCurrentChatId(null); setMessages([]); }}
            className={`w-full flex items-center justify-center space-x-2 rounded-lg p-2.5 text-sm transition-colors shadow-sm font-medium ${isDark ? 'bg-indigo-900/40 hover:bg-indigo-800/60 text-indigo-300 border border-indigo-800/50' : 'bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700'}`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.147a60.436 60.436 0 00-.491 6.347A48.627 48.627 0 0112 20.904a48.627 48.627 0 018.232-4.41 60.46 60.46 0 00-.491-6.347m-15.482 0a50.57 50.57 0 00-2.658-.813A59.905 59.905 0 0112 3.493a59.902 59.902 0 0110.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.697 50.697 0 0112 13.489a50.702 50.702 0 017.74-3.342M6.75 15a.75.75 0 100-1.5.75.75 0 000 1.5zm0 0v-3.675A55.378 55.378 0 0112 8.443m-7.007 11.55A5.981 5.981 0 006.75 15.75v-1.5" />
            </svg>
            <span>Practice Quiz</span>
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-3 space-y-1 scrollbar-hide">
          <p className={`text-xs font-semibold mb-3 px-2 mt-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Chat History</p>
          {chats.map(chat => (
            <div key={chat.id} className="relative group flex items-center">
              <button 
                onClick={() => loadChat(chat.id)}
                className={`w-full text-left truncate text-sm rounded-lg px-3 py-2.5 transition-colors pr-16 ${
                  currentChatId === chat.id 
                    ? (isDark ? 'bg-gray-800 text-white font-medium' : 'bg-blue-50 text-blue-700 font-medium')
                    : (isDark ? 'text-gray-300 hover:bg-gray-800/50' : 'text-gray-600 hover:bg-gray-100')
                }`}
              >
                {chat.title}
              </button>
              <div className="absolute right-2 flex space-x-1 opacity-0 group-hover:opacity-100 transition-opacity bg-transparent backdrop-blur-sm rounded">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    renameChat(chat.id);
                  }}
                  title="Rename Chat"
                  className={`p-1 rounded ${
                    isDark ? 'hover:bg-gray-700 text-gray-400 hover:text-blue-400' : 'hover:bg-gray-200 text-gray-500 hover:text-blue-600'
                  }`}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3.5 h-3.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125" />
                  </svg>
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteChat(chat.id);
                  }}
                  title="Delete Chat"
                  className={`p-1 rounded ${
                    isDark ? 'hover:bg-gray-700 text-gray-400 hover:text-red-400' : 'hover:bg-gray-200 text-gray-500 hover:text-red-500'
                  }`}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3.5 h-3.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                  </svg>
                </button>
              </div>
            </div>
          ))}
          {chats.length === 0 && (
            <p className={`text-xs px-2 italic ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>No previous chats found.</p>
          )}
        </div>
        
        <div className={`p-3 border-t relative transition-colors duration-300 ${isDark ? 'border-gray-800' : 'border-gray-200'}`}>
          {showSettings && (
            <div className={`absolute bottom-16 left-3 right-3 border rounded-lg shadow-lg py-1 z-50 animate-fade-in ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200 shadow-xl'}`}>
              <div className={`px-3 py-2 border-b flex items-center space-x-2 ${isDark ? 'border-gray-700' : 'border-gray-100'}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isDark ? 'bg-gray-700 text-gray-300' : 'bg-gray-100 text-gray-500'}`}>
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                    <path fillRule="evenodd" d="M7.5 6a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM3.751 20.105a8.25 8.25 0 0116.498 0 .75.75 0 01-.437.695A18.683 18.683 0 0112 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 01-.437-.695z" clipRule="evenodd" />
                  </svg>
                </div>
                <div>
                  <p className={`text-sm font-medium ${isDark ? 'text-white' : 'text-gray-800'}`}>Guest Account</p>
                  <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Offline Session</p>
                </div>
              </div>
              <button 
                onClick={() => {
                  if(window.confirm('Are you sure you want to delete all chat history?')) {
                    setChats([]);
                    handleNewChat();
                  }
                  setShowSettings(false);
                }}
                className={`w-full text-left px-3 py-2 text-sm text-red-500 transition-colors ${isDark ? 'hover:bg-gray-700' : 'hover:bg-red-50'}`}
              >
                Clear all conversations
              </button>
            </div>
          )}
          <button 
            onClick={() => setShowSettings(!showSettings)}
            className={`w-full flex items-center justify-between rounded-lg p-2 transition-colors ${isDark ? 'hover:bg-gray-800' : 'hover:bg-gray-100'}`}
          >
            <div className="flex items-center space-x-3">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isDark ? 'bg-gray-700 text-gray-300' : 'bg-gray-200 text-gray-600'}`}>
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                  <path fillRule="evenodd" d="M7.5 6a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM3.751 20.105a8.25 8.25 0 0116.498 0 .75.75 0 01-.437.695A18.683 18.683 0 0112 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 01-.437-.695z" clipRule="evenodd" />
                </svg>
              </div>
              <span className={`text-sm font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Guest</span>
            </div>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={`w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 15L12 18.75 15.75 15m-7.5-6L12 5.25 15.75 9" />
            </svg>
          </button>
        </div>
      </aside>

      {/* Main Chat Area */}
      <div className={`flex-1 flex flex-col min-w-0 transition-colors duration-300 relative ${isDark ? 'bg-gray-900' : 'bg-gray-50'}`}>
        
        {/* Header */}
        <header className={`backdrop-blur-sm border-b p-4 sticky top-0 z-10 flex items-center justify-between transition-colors duration-300 ${isDark ? 'bg-gray-900/80 border-gray-800' : 'bg-white/80 border-gray-200 shadow-sm'}`}>
          <div className="flex items-center">
            {!isSidebarOpen && (
              <button 
                onClick={() => setIsSidebarOpen(true)}
                className={`p-2 mr-3 -ml-2 rounded-md transition-colors ${isDark ? 'text-gray-300 hover:bg-gray-800' : 'text-gray-600 hover:bg-gray-100'}`}
                title="Open Sidebar"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                </svg>
              </button>
            )}
            <div>
              <h1 className="text-xl font-bold text-blue-500">CodeMentor AI</h1>
              <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>100% Offline Local Pipeline (Ollama)</p>
            </div>
          </div>
          <div className="flex space-x-3 items-center">
            {messages.length > 1 && (
              <button 
                onClick={handleExportChat}
                className={`p-2 rounded-full transition-colors ${isDark ? 'bg-gray-800 text-blue-400 hover:bg-gray-700' : 'bg-gray-100 text-blue-600 hover:bg-gray-200'}`}
                title="Export Chat as Markdown"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                </svg>
              </button>
            )}
            <button 
              onClick={() => setIsDark(!isDark)}
              className={`p-2 rounded-full transition-colors ${isDark ? 'bg-gray-800 text-yellow-400 hover:bg-gray-700' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
              title="Toggle Light/Dark Mode"
            >
              {isDark ? (
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                  <path d="M12 2.25a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0V3a.75.75 0 01.75-.75zM7.5 12a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM18.894 6.166a.75.75 0 00-1.06-1.06l-1.591 1.59a.75.75 0 101.06 1.061l1.591-1.59zM21.75 12a.75.75 0 01-.75.75h-2.25a.75.75 0 010-1.5H21a.75.75 0 01.75.75zM17.834 18.894a.75.75 0 001.06-1.06l-1.59-1.591a.75.75 0 10-1.061 1.06l1.59 1.591zM12 18a.75.75 0 01.75.75V21a.75.75 0 01-1.5 0v-2.25A.75.75 0 0112 18zM7.758 17.303a.75.75 0 00-1.061-1.06l-1.591 1.59a.75.75 0 001.06 1.061l1.591-1.59zM6 12a.75.75 0 01-.75.75H3a.75.75 0 010-1.5h2.25A.75.75 0 016 12zM6.697 7.757a.75.75 0 001.06-1.06l-1.59-1.591a.75.75 0 00-1.061 1.06l1.59 1.591z" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                  <path fillRule="evenodd" d="M9.528 1.718a.75.75 0 01.162.819A8.97 8.97 0 009 6a9 9 0 009 9 8.97 8.97 0 003.463-.69.75.75 0 01.981.98 10.503 10.503 0 01-9.694 6.46c-5.799 0-10.5-4.701-10.5-10.5 0-4.368 2.667-8.112 6.46-9.694a.75.75 0 01.818.162z" clipRule="evenodd" />
                </svg>
              )}
            </button>
            <span className={`px-2 py-1 text-xs rounded-full border hidden sm:block ${isDark ? 'bg-green-900 text-green-300 border-green-700' : 'bg-green-100 text-green-700 border-green-300'}`}>Qwen 2.5 Coder Running</span>
          </div>
        </header>

        {/* Scroll to Bottom Button */}
        {showScrollButton && (
          <button 
            onClick={() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
            className={`absolute bottom-24 left-1/2 -translate-x-1/2 p-2 rounded-full shadow-lg border transition-all animate-fade-in z-20 ${
              isDark ? 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 13.5L12 21m0 0l-7.5-7.5M12 21V3" />
            </svg>
          </button>
        )}

        {/* Main Content Area */}
        {isConfiguringQuiz ? (
          <main className="flex-1 overflow-y-auto p-4 md:p-8 flex flex-col items-center justify-center">
            <div className={`w-full max-w-md p-8 rounded-2xl shadow-xl border ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
              <div className="flex items-center justify-center space-x-3 mb-6 text-indigo-500">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-10 h-10">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.147a60.436 60.436 0 00-.491 6.347A48.627 48.627 0 0112 20.904a48.627 48.627 0 018.232-4.41 60.46 60.46 0 00-.491-6.347m-15.482 0a50.57 50.57 0 00-2.658-.813A59.905 59.905 0 0112 3.493a59.902 59.902 0 0110.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.697 50.697 0 0112 13.489a50.702 50.702 0 017.74-3.342M6.75 15a.75.75 0 100-1.5.75.75 0 000 1.5zm0 0v-3.675A55.378 55.378 0 0112 8.443m-7.007 11.55A5.981 5.981 0 006.75 15.75v-1.5" />
                </svg>
                <h2 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Practice Quiz</h2>
              </div>
              
              <div className="space-y-6">
                <div>
                  <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Language</label>
                  <select 
                    value={quizLang} 
                    onChange={e => setQuizLang(e.target.value)}
                    className={`w-full p-3 rounded-lg border focus:ring-2 focus:ring-indigo-500 outline-none ${isDark ? 'bg-gray-900 border-gray-700 text-white' : 'bg-gray-50 border-gray-300 text-gray-900'}`}
                  >
                    <option value="Python">Python</option>
                    <option value="Java">Java</option>
                  </select>
                </div>
                
                <div>
                  <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Difficulty Level (1-5)</label>
                  <div className="flex items-center justify-between space-x-2">
                    <input 
                      type="range" 
                      min="1" max="5" 
                      value={quizDiff} 
                      onChange={e => setQuizDiff(e.target.value)}
                      className="w-full accent-indigo-500"
                    />
                    <span className={`font-bold w-6 text-center ${isDark ? 'text-white' : 'text-gray-900'}`}>{quizDiff}</span>
                  </div>
                </div>

                <div>
                  <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Question Type</label>
                  <select 
                    value={quizType} 
                    onChange={e => setQuizType(e.target.value)}
                    className={`w-full p-3 rounded-lg border focus:ring-2 focus:ring-indigo-500 outline-none ${isDark ? 'bg-gray-900 border-gray-700 text-white' : 'bg-gray-50 border-gray-300 text-gray-900'}`}
                  >
                    <option value="Multiple Choice">Multiple Choice</option>
                    <option value="Code Writing">Code Writing</option>
                  </select>
                </div>
                
                <button 
                  onClick={startQuiz}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 rounded-xl transition-all shadow-md mt-4"
                >
                  Start Quiz Now
                </button>
              </div>
            </div>
          </main>
        ) : (
          <main 
            ref={chatContainerRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto p-4 md:p-6 scrollbar-hide flex flex-col"
          >
            {messages.map((msg, index) => {
              if (msg.isHidden) return null;
              return (
                <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} mb-6`}>
              
              {/* AI Avatar */}
              {msg.role === 'assistant' && (
                <div className={`w-8 h-8 rounded-full flex-shrink-0 mr-3 flex items-center justify-center mt-1 shadow-sm ${isDark ? 'bg-blue-900/50 text-blue-400' : 'bg-blue-100 text-blue-600'}`}>
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                    <path d="M16.5 7.5h-9v9h9v-9z" />
                    <path fillRule="evenodd" d="M8.25 2.25A.75.75 0 019 3v.75h2.25V3a.75.75 0 011.5 0v.75H15V3a.75.75 0 011.5 0v.75h.75a3 3 0 013 3v.75H21A.75.75 0 0121 9h-.75v2.25H21a.75.75 0 010 1.5h-.75V15H21a.75.75 0 010 1.5h-.75v.75a3 3 0 01-3 3h-.75V21a.75.75 0 01-1.5 0v-.75h-2.25V21a.75.75 0 01-1.5 0v-.75H9V21a.75.75 0 01-1.5 0v-.75h-.75a3 3 0 01-3-3v-.75H3A.75.75 0 013 15h.75v-2.25H3a.75.75 0 010-1.5h.75V9H3a.75.75 0 010-1.5h.75V6.75a3 3 0 013-3h.75V3a.75.75 0 01.75-.75zM6 6.75A1.5 1.5 0 017.5 5.25h9a1.5 1.5 0 011.5 1.5v9a1.5 1.5 0 01-1.5 1.5h-9a1.5 1.5 0 01-1.5-1.5v-9z" clipRule="evenodd" />
                  </svg>
                </div>
              )}

              {/* Message Bubble */}
              <div 
                className={`max-w-[85%] md:max-w-[75%] rounded-2xl p-4 shadow-sm relative group transition-colors duration-300 ${
                  msg.role === 'user' 
                    ? 'bg-blue-600 text-white rounded-br-none' 
                    : (isDark ? 'bg-gray-800 border-gray-700 rounded-bl-none border' : 'bg-white border-gray-200 rounded-bl-none border')
                }`}
              >
                <div className={`max-w-none ${msg.role === 'user' ? 'text-white whitespace-pre-wrap' : (isDark ? 'prose prose-invert' : 'prose text-gray-800')}`}>
                  {msg.files && msg.files.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-2">
                      {msg.files.map((f, i) => (
                        <div key={i} className="flex items-center space-x-1 text-xs px-2.5 py-1 rounded-md bg-white/20 border border-white/30 text-white font-medium">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3 h-3">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                          </svg>
                          <span className="truncate max-w-[150px]">{f.name}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {msg.content === '' && msg.role === 'assistant' && !msg.isDone ? (
                    <div className="flex space-x-2 items-center h-6 px-1">
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                    </div>
                  ) : (
                    <ReactMarkdown components={{ code: (props) => <CodeBlock {...props} isDark={isDark} /> }}>
                      {msg.content}
                    </ReactMarkdown>
                  )}
                </div>

                {msg.role === 'assistant' && msg.content && !msg.isCancelled && !msg.isWelcome && (
                  <div className="mt-4 flex justify-start">
                    <button 
                      onClick={() => handleCopyMessage(msg.content, index)}
                      className={`flex items-center space-x-1.5 rounded px-3 py-1.5 transition-all text-xs border ${
                        copiedTextIndex === index
                          ? 'bg-green-900/30 border-green-700 text-green-400'
                          : isDark 
                            ? 'bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white border-gray-600' 
                            : 'bg-white hover:bg-gray-50 text-gray-600 hover:text-gray-900 border-gray-300'
                      }`}
                    >
                      {copiedTextIndex === index ? (
                        <>
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                          </svg>
                          <span className="font-medium">Copied!</span>
                        </>
                      ) : (
                        <>
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3.5 h-3.5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" />
                          </svg>
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {msg.isDone && !msg.isCancelled && msg.citations && msg.citations.length > 0 && (
                  <div className={`mt-4 pt-3 border-t animate-fade-in ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
                    <p className={`text-xs font-semibold mb-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Sources used:</p>
                    <ul className="text-xs text-blue-500 list-disc list-inside space-y-1">
                      {msg.citations.map((cite, i) => (
                        <li key={i}><a href={cite} target="_blank" rel="noreferrer" className="hover:underline">{cite}</a></li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* User Avatar */}
              {msg.role === 'user' && (
                <div className={`w-8 h-8 rounded-full flex-shrink-0 ml-3 flex items-center justify-center mt-1 shadow-sm ${isDark ? 'bg-gray-800 text-gray-300' : 'bg-gray-200 text-gray-600'}`}>
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                    <path fillRule="evenodd" d="M7.5 6a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM3.751 20.105a8.25 8.25 0 0116.498 0 .75.75 0 01-.437.695A18.683 18.683 0 0112 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 01-.437-.695z" clipRule="evenodd" />
                  </svg>
                </div>
              )}
            </div>
              );
            })}

            {messages.length === 1 && messages[0].isWelcome && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 max-w-lg w-full animate-fade-in">
                {SUGGESTED_PROMPTS.map((prompt, idx) => (
                  <button 
                    key={idx}
                    onClick={() => submitMessage(prompt.title)}
                    className={`flex flex-col items-start px-3 py-2 text-left rounded-lg border transition-all duration-200 shadow-sm group ${
                      isDark 
                        ? 'bg-gray-800/30 border-gray-700 hover:bg-gray-700 hover:border-gray-500' 
                        : 'bg-white border-gray-200 hover:bg-blue-50 hover:border-blue-200'
                    }`}
                  >
                    <div className="flex justify-between items-center w-full">
                      <span className={`text-xs font-semibold ${isDark ? 'text-gray-300 group-hover:text-blue-400' : 'text-gray-700 group-hover:text-blue-600'}`}>
                        {prompt.title}
                      </span>
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className={`w-3 h-3 opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0 ${isDark ? 'text-blue-400' : 'text-blue-600'}`}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12h15m0 0l-6.75-6.75M19.5 12l-6.75 6.75" />
                      </svg>
                    </div>
                    <span className={`text-[10px] mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                      {prompt.subtitle}
                    </span>
                  </button>
                ))}
              </div>
            )}
            <div ref={messagesEndRef} className="h-4" />
          </main>
        )}

        {/* Input Area */}
        {!isConfiguringQuiz && (
        <footer 
          className={`p-4 border-t transition-colors duration-300 relative z-10 ${isDark ? 'bg-gray-900 border-gray-800' : 'bg-gray-50 border-gray-200'} ${isDragging ? (isDark ? 'bg-gray-800 border-blue-500 border-2 border-dashed' : 'bg-blue-50 border-blue-400 border-2 border-dashed') : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="max-w-4xl mx-auto flex flex-col space-y-2 relative">
            {attachedFiles.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-1">
                {attachedFiles.map((f, i) => (
                  <div key={i} className={`flex items-center space-x-1 text-xs px-2.5 py-1.5 rounded-md border ${isDark ? 'bg-gray-800 border-gray-700 text-gray-300' : 'bg-white border-gray-300 text-gray-700 shadow-sm'}`}>
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3.5 h-3.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                    </svg>
                    <span className="truncate max-w-[150px] font-medium">{f.name}</span>
                    <button type="button" onClick={() => removeFile(i)} className={`ml-1 rounded-full p-0.5 hover:bg-red-500 hover:text-white transition-colors ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5">
                        <path fillRule="evenodd" d="M5.47 5.47a.75.75 0 011.06 0L12 10.94l5.47-5.47a.75.75 0 111.06 1.06L13.06 12l5.47 5.47a.75.75 0 11-1.06 1.06L12 13.06l-5.47 5.47a.75.75 0 01-1.06-1.06L10.94 12 5.47 6.53a.75.75 0 010-1.06z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}
            <form onSubmit={handleSubmit} className="relative flex items-end">
              <input 
                type="file" 
                multiple 
                ref={fileInputRef} 
                onChange={handleFileAttach} 
                className="hidden" 
                accept=".py,.java,.txt,.md,.js,.json,.html,.css,.cpp,.c,.h,.pdf,.docx"
              />
              <button 
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`absolute left-2.5 bottom-2.5 p-2 rounded-full transition-colors flex items-center justify-center ${isDark ? 'text-gray-400 hover:bg-gray-700 hover:text-gray-200' : 'text-gray-500 hover:bg-gray-200 hover:text-gray-800'}`}
                title="Attach files"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01l-.01.01m5.699-9.941l-7.81 7.81a1.5 1.5 0 002.112 2.13" />
                </svg>
              </button>
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => { setInput(e.target.value); handleInputResize(e); }}
                onKeyDown={handleKeyDown}
                placeholder="Ask a question or drag a file..."
                disabled={!!abortController && !isLoading} 
                rows={1}
                style={{ minHeight: '52px', maxHeight: '200px', scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                className={`w-full rounded-2xl pl-12 pr-[90px] py-3.5 resize-none overflow-y-auto focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-sm disabled:opacity-50 transition-colors duration-300 border [&::-webkit-scrollbar]:hidden ${
                  isDark 
                    ? 'bg-gray-800 border-gray-700 text-white focus:border-blue-500' 
                    : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500'
                }`}
              />
              
              <button 
                type="button" 
                onClick={toggleListening}
                className={`absolute right-12 bottom-2.5 p-2 rounded-full transition-colors flex items-center justify-center ${
                  isListening 
                    ? 'bg-red-500/20 text-red-500 animate-pulse' 
                    : (isDark ? 'text-gray-400 hover:bg-gray-700 hover:text-gray-200' : 'text-gray-500 hover:bg-gray-200 hover:text-gray-800')
                }`}
                title={isListening ? "Stop listening" : "Start voice typing"}
              >
                {isListening ? (
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                    <rect x="6" y="6" width="12" height="12" rx="2" />
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
                  </svg>
                )}
              </button>
              
              {abortController ? (
                <button 
                  type="button" 
                  onClick={handleStop}
                  className="absolute right-2.5 bottom-2.5 bg-red-500 hover:bg-red-600 text-white rounded-full p-2 transition-colors group flex items-center justify-center shadow-sm"
                  title="Stop Generating"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                    <rect x="6" y="6" width="12" height="12" rx="2" />
                  </svg>
                </button>
              ) : (
                <button 
                  type="submit" 
                  disabled={!input.trim() && attachedFiles.length === 0}
                  className="absolute right-2.5 bottom-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full p-2 disabled:opacity-50 transition-colors flex items-center justify-center shadow-sm"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                    <path d="M3.478 2.404a.75.75 0 00-.926.941l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.404z" />
                  </svg>
                </button>
              )}
            </form>
          </div>
          <p className={`text-center text-xs mt-3 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>100% Local Inference • Always verify code</p>
        </footer>
        )}
      </div>
    </div>
  );
}
