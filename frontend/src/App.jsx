import { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

export default function App() {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'Hello! I am CodeMentor AI, your 100% Local Python and Java expert. How can I help you today?', citations: [] }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMessage = { role: 'user', content: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      // Send message to FastAPI backend
      const response = await fetch('http://127.0.0.1:8000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: userMessage.content,
          history: messages.slice(-4)
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(errorData?.detail || 'Failed to connect to the backend.');
      }

      // Prepare an empty assistant message to stream into
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: '', citations: [] }
      ]);
      
      setIsLoading(false); // Stop loading animation since streaming is starting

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
          buffer = blocks.pop(); // Keep incomplete block in buffer
          
          for (let block of blocks) {
            if (block.startsWith('data: ')) {
              const dataStr = block.slice(6).trim();
              if (dataStr === '[DONE]') {
                done = true;
                break;
              }
              
              try {
                const data = JSON.parse(dataStr);
                
                setMessages((prev) => {
                  const newMessages = [...prev];
                  const lastIndex = newMessages.length - 1;
                  const updatedMessage = { ...newMessages[lastIndex] };
                  
                  if (data.citations) {
                    updatedMessage.citations = data.citations;
                  }
                  if (data.chunk) {
                    updatedMessage.content += data.chunk;
                  }
                  
                  newMessages[lastIndex] = updatedMessage;
                  return newMessages;
                });
              } catch (err) {
                console.error("Error parsing stream data", err);
              }
            }
          }
        }
      }

    } catch (error) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `⚠️ Error: ${error.message}`, citations: [] }
      ]);
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-gray-900 text-gray-100 font-sans">
      
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700 p-4 shadow-md flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-blue-400">CodeMentor AI</h1>
          <p className="text-xs text-gray-400">100% Offline Local Pipeline (Ollama)</p>
        </div>
        <div className="flex space-x-2">
          <span className="px-2 py-1 text-xs bg-green-900 text-green-300 rounded-full border border-green-700">Online</span>
        </div>
      </header>

      {/* Chat Container */}
      <main className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 scrollbar-hide">
        {messages.map((msg, index) => (
          <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div 
              className={`max-w-[85%] md:max-w-[75%] rounded-2xl p-4 shadow-lg ${
                msg.role === 'user' 
                  ? 'bg-blue-600 text-white rounded-br-none' 
                  : 'bg-gray-800 border border-gray-700 rounded-bl-none'
              }`}
            >
              {/* Message Content with Markdown Support */}
              <div className="prose prose-invert max-w-none">
                <ReactMarkdown
                  components={{
                    code({node, inline, className, children, ...props}) {
                      const match = /language-(\w+)/.exec(className || '')
                      return !inline && match ? (
                        <SyntaxHighlighter
                          {...props}
                          children={String(children).replace(/\n$/, '')}
                          style={vscDarkPlus}
                          language={match[1]}
                          PreTag="div"
                          className="rounded-md my-2"
                        />
                      ) : (
                        <code {...props} className="bg-gray-700 text-blue-300 px-1.5 py-0.5 rounded text-sm">
                          {children}
                        </code>
                      )
                    }
                  }}
                >
                  {msg.content}
                </ReactMarkdown>
              </div>

              {/* Citations Footer */}
              {msg.citations && msg.citations.length > 0 && (
                <div className="mt-4 pt-3 border-t border-gray-700">
                  <p className="text-xs text-gray-400 font-semibold mb-1">Sources used:</p>
                  <ul className="text-xs text-blue-400 list-disc list-inside space-y-1">
                    {msg.citations.map((cite, i) => (
                      <li key={i}><a href={cite} target="_blank" rel="noreferrer" className="hover:underline">{cite}</a></li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        ))}

        {/* Loading Indicator */}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-gray-800 border border-gray-700 rounded-2xl rounded-bl-none p-4 flex space-x-2 items-center shadow-lg">
              <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"></div>
              <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
              <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </main>

      {/* Input Area */}
      <footer className="p-4 bg-gray-800 border-t border-gray-700">
        <form onSubmit={handleSubmit} className="max-w-4xl mx-auto relative flex items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a Python or Java question..."
            disabled={isLoading}
            className="w-full bg-gray-900 border border-gray-700 text-white rounded-full pl-6 pr-14 py-3 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 shadow-inner disabled:opacity-50"
          />
          <button 
            type="submit" 
            disabled={isLoading || !input.trim()}
            className="absolute right-2 bg-blue-600 hover:bg-blue-700 text-white rounded-full p-2 disabled:opacity-50 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
              <path d="M3.478 2.404a.75.75 0 00-.926.941l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.404z" />
            </svg>
          </button>
        </form>
        <p className="text-center text-xs text-gray-500 mt-3">100% Local Inference • Always verify code</p>
      </footer>
    </div>
  );
}
