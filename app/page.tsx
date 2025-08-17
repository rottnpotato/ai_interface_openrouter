"use client";
import { useState, useRef, useEffect } from "react";
import {
  Send,
  PlusCircle,
  AlertCircle,
  Loader2,
  MessageSquare,
  Copy,
  CheckCircle,
  X,
  Menu,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ModelSelector } from "@/components/model-selector";
import { CodeArtifact } from "@/components/code-artifact";
import { Avatar } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { extractCodeBlocks, type CodeBlock } from "@/utils/code-extractor";
import { ThemeToggle } from "@/components/theme-toggle";
import { ConversationSidebar } from "@/components/conversation-sidebar";
import { useModelSelection } from "@/hooks/use-model-selection";
import { useCustomChat } from "@/hooks/use-custom-chat";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import "katex/dist/katex.min.css";
import "highlight.js/styles/github-dark.css";

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
}


export default function ChatPage() {
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const { selectedModel, handleModelChange } = useModelSelection(
    "google/gemini-2.0-pro-exp-02-05:free"
  );
  const [apiKeySet, setApiKeySet] = useState(false);
  const [codeBlocks, setCodeBlocks] = useState<Record<string, CodeBlock[]>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [copiedContent, setCopiedContent] = useState<string | null>(null);
  const [localMessages, setLocalMessages] = useState<Message[]>([]);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(false);

  const copyToClipboard = (content: string) => {
    navigator.clipboard.writeText(content);
    setCopiedContent(content);
    setTimeout(() => setCopiedContent(null), 2000);
  };

  useEffect(() => {
    const initApp = async () => {
      try {
        const response = await fetch("/api/conversations");
        const conversations = await response.json();

        if (conversations.length === 0) {
          const newConvResponse = await fetch("/api/conversations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: "New Conversation" }),
          });
          const newConversation = await newConvResponse.json();
          setActiveConversationId(newConversation.id);
        } else {
          setActiveConversationId(conversations[0].id);
        }

        setIsInitialized(true);
      } catch (error) {
        console.error("Error initializing app:", error);
        setIsInitialized(true);
      }
    };

    initApp();
  }, []);

  const {
    messages,
    input,
    handleInputChange,
    handleSubmit: chatHandleSubmit,
    isLoading,
    setMessages,
    error,
    reload,
  
  } = useCustomChat({
    api: "/api/chat",
    body: {
      model: selectedModel,
    },
    id: activeConversationId || undefined,
    onFinish: async (message) => {
      if (message.content && activeConversationId) {
        await fetch("/api/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: activeConversationId,
            role: "assistant",
            content: message.content,
          }),
        });

        const extractedBlocks = extractCodeBlocks(message.content);
        if (extractedBlocks.length > 0) {
          setCodeBlocks((prev) => ({
            ...prev,
            [message.id]: extractedBlocks,
          }));
        }
      }
      setRetryCount(0);
    },
    onError: (error) => {
      console.error("Chat error:", error);
      setErrorMessage(error.message || "Failed to communicate with AI service");
      setRetryCount((prev) => prev + 1);
      if (retryCount >= 2) {
        setErrorMessage(
          `Multiple errors with model ${selectedModel}. Try selecting a different model.`
        );
      }
    },
  });

  useEffect(() => {
    if (messages && Array.isArray(messages) && messages.length > 0) {
  
      const filteredLocalMessages = localMessages.filter(msg => !msg.id.startsWith('placeholder-'));
      
     
      setLocalMessages(messages as Message[]);
    }
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    setShouldAutoScroll(false);

    if (activeConversationId && input.trim()) {
      await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: activeConversationId,
          role: "user",
          content: input.trim(),
        }),
      });
      
      const tempId = Date.now().toString();
      const newUserMessage: Message = {
        id: tempId,
        role: 'user',
        content: input.trim()
      };
      
 
      setLocalMessages(prev => [
        ...prev, 
        newUserMessage,
        {
          id: `placeholder-${tempId}`,
          role: 'assistant',
          content: ''
        }
      ]);
    }

    chatHandleSubmit(e);
  };

  const handleRetry = () => {
    setErrorMessage(null);
    reload();
  };

  const handleCreateNewConversation = async () => {
    try {
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "New Conversation" }),
      });
      const newConversation = await response.json();
      setActiveConversationId(newConversation.id);
      setMessages([]);
      setLocalMessages([]);
      setCodeBlocks({});
      setErrorMessage(null);
      setRetryCount(0);
    } catch (error) {
      console.error("Error creating new conversation:", error);
    }
  };

  useEffect(() => {
    const checkApiKey = async () => {
      try {
        const response = await fetch("/api/check-api-key");
        const { hasKey } = await response.json();
        setApiKeySet(hasKey);
      } catch (error) {
        console.error("Failed to check API key:", error);
        setApiKeySet(false);
      }
    };

    checkApiKey();
  }, []);

  useEffect(() => {
    const loadConversationMessages = async () => {
      if (!activeConversationId || !isInitialized) return;

      try {
        const response = await fetch(
          `/api/conversations/${activeConversationId}/messages`
        );
        const fetchedMessages = await response.json();
        if (Array.isArray(fetchedMessages)) {
          const chatMessages = fetchedMessages.map((msg) => ({
            id: msg.id,
            role: msg.role as 'user' | 'assistant' | 'system',
            content: msg.content,
          }));

          setMessages(chatMessages);
          setLocalMessages(chatMessages);

          const newCodeBlocks: Record<string, CodeBlock[]> = {};
          chatMessages.forEach((msg) => {
            if (msg.role === "assistant" && msg.content) {
              const extractedBlocks = extractCodeBlocks(msg.content);
              if (extractedBlocks.length > 0) {
                newCodeBlocks[msg.id] = extractedBlocks;
              }
            }
          });
          setCodeBlocks(newCodeBlocks);
        }
      } catch (error) {
        console.error("Error loading messages:", error);
      }
    };

    loadConversationMessages();
  }, [activeConversationId, isInitialized, setMessages]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isLoading && stop) {
        stop();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isLoading, stop]);


  const isAtBottom = () => {
    if (scrollAreaRef.current) {
      const element = scrollAreaRef.current;
    
      return Math.abs((element.scrollHeight - element.scrollTop) - element.clientHeight) < 100;
    }
    return false;
  };


  useEffect(() => {

    if (shouldAutoScroll) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    
    
    if (shouldAutoScroll && !isLoading) {
      setShouldAutoScroll(false);
    }
  }, [localMessages, isLoading, shouldAutoScroll]);

  if (!apiKeySet) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-background dark:bg-gray-900">
        <Card className="w-full max-w-2xl shadow-lg">
          <CardContent className="pt-6">
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>API Key Required</AlertTitle>
              <AlertDescription>
                Please set your OpenRouter API key in the environment variables to continue.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!isInitialized) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background dark:bg-gray-900">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-2 text-foreground">Loading...</span>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-background dark:bg-gray-900 transition-colors">
      <ConversationSidebar
        activeConversationId={activeConversationId || undefined}
        onSelectConversation={(id) => {
          setActiveConversationId(id);
          setErrorMessage(null);
          setRetryCount(0);
        }}
        onCreateConversation={handleCreateNewConversation}
      />

      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="flex items-center justify-between p-4 border-b dark:border-gray-700 bg-background/95 dark:bg-gray-800/90 backdrop-blur-sm transition-colors shadow-md">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="mr-2 md:hidden"
              onClick={() => {
                
                const sidebarToggle = document.querySelector('[data-sidebar-toggle="true"]');
                if (sidebarToggle && sidebarToggle instanceof HTMLButtonElement) {
                  sidebarToggle.click();
                }
              }}
            >
              <Menu className="h-5 w-5" />
              <span className="sr-only">Toggle Sidebar</span>
            </Button>
            <h1 className="text-xl font-bold tracking-tight text-foreground">AI Chat</h1>
          </div>
          <div className="flex items-center gap-2">
            <ModelSelector
              selectedModel={selectedModel}
              onModelChange={handleModelChange}
            />
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 overflow-hidden relative">
          <ScrollArea className="h-full" ref={scrollAreaRef}>
            <div className="max-w-3xl mx-auto p-4 pb-32 space-y-4">
              {localMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-[calc(100vh-16rem)] text-center">
                  <MessageSquare
                    className="h-12 w-12 mb-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <h2 className="text-lg font-semibold mb-2 text-foreground">
                    Welcome to AI Chat
                  </h2>
                  <p className="text-muted-foreground mb-4">
                    Start a conversation by sending a message below.
                  </p>
                </div>
              ) : (
                <>
                  {localMessages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex flex-col ${
                        message.role === "assistant" ? "items-start" : "items-end"
                      }`}
                    >
                      <div
                        className={`rounded-lg px-4 py-3 max-w-[85%] shadow-sm transition-all duration-200 ${
                          message.role === "assistant"
                            ? "bg-muted dark:bg-gray-800 text-foreground"
                            : "bg-secondary text-primary-foreground"
                        }`}
                      >
                        {message.role === "assistant" ? (
                          <div className="prose max-w-none dark:prose-invert">
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm, remarkMath]}
                              rehypePlugins={[rehypeKatex, rehypeHighlight]}
                              components={{
                                code({ node, className, children, ...props }) {
                                  const match = /language-(\w+)/.exec(className || "");
                                  const code = String(children).trim();
                                  
                                  if (match) {
                                    return (
                                      <div className="relative group">
                                        <pre className="!bg-muted/50 !p-2 !rounded-md">
                                          <code className={`language-${match[1]}`} {...props}>
                                            {children}
                                          </code>
                                        </pre>
                                        <button
                                          onClick={() => copyToClipboard(code)}
                                          className="absolute top-2 right-2 p-1 rounded-md bg-muted/80 hover:bg-muted text-foreground/70 hover:text-foreground transition-colors"
                                          aria-label="Copy code"
                                        >
                                          {copiedContent === code ? (
                                            <CheckCircle className="h-4 w-4" />
                                          ) : (
                                            <Copy className="h-4 w-4" />
                                          )}
                                        </button>
                                      </div>
                                    );
                                  }
                                  return <code className="bg-muted/50 px-1 py-0.5 rounded" {...props}>{children}</code>;
                                },
                                math({ node }) {
                                  const latex = node.data?.math;
                                  return (
                                    <div className="relative group">
                                      <div className="katex-math my-2 p-2 rounded-md bg-muted/50">
                                        {node.children}
                                      </div>
                                      <button
                                        onClick={() => copyToClipboard(latex)}
                                        className="absolute top-2 right-2 p-1 rounded-md bg-muted/80 hover:bg-muted text-foreground/70 hover:text-foreground transition-colors"
                                        aria-label="Copy math"
                                      >
                                        {copiedContent === latex ? (
                                          <CheckCircle className="h-4 w-4" />
                                        ) : (
                                          <Copy className="h-4 w-4" />
                                        )}
                                      </button>
                                    </div>
                                  );
                                },
                                inlineMath({ node }) {
                                  const latex = node.data?.math;
                                  return (
                                    <span className="relative group">
                                      <span className="katex-inline-math">{node.children}</span>
                                      <button
                                        onClick={() => copyToClipboard(latex)}
                                        className="absolute -top-2 -right-2 p-1 opacity-0 group-hover:opacity-100 transition-op rounded rounded-md bg-muted/80 hover:bg-muted text-foreground/70 hover:text-foreground"
                                        aria-label="Copy math"
                                      >
                                        {copiedContent === latex ? (
                                          <CheckCircle className="h-3 w-3" />
                                        ) : (
                                          <Copy className="h-3 w-3" />
                                        )}
                                      </button>
                                    </span>
                                  );
                                }
                              }}
                            >
                              {message.content}
                            </ReactMarkdown>
                          </div>
                        ) : (
                          <div className="prose max-w-none prose-invert">
                            {message.content}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                  {isLoading && (
                    <div className="flex items-center justify-start">
                      <div className="bg-muted dark:bg-gray-800 rounded-lg px-4 py-3 max-w-[85%] shadow-sm">
                        <div className="flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span className="text-sm text-muted-foreground">
                            AI is thinking...
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                  {errorMessage && (
                    <div className="flex items-center justify-start">
                      <div className="bg-destructive/10 dark:bg-red-900 text-destructive dark:text-white rounded-lg px-4 py-3 max-w-[85%] shadow-sm">
                        <div className="flex items-center gap-2 mb-2">
                          <AlertCircle className="h-4 w-4" />
                          <span className="text-sm font-medium">Error</span>
                        </div>
                        <p className="text-sm">{errorMessage}</p>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleRetry}
                          className="mt-2"
                        >
                          Try Again
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>
        </main>

        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-background to-background/80 dark:from-gray-900 dark:to-gray-900/80 pt-6 pb-4 border-t border-border dark:border-gray-700 backdrop-blur-sm transition-colors">
          <div className="max-w-3xl mx-auto px-4">
            <form onSubmit={handleSubmit} className="relative">
              <Textarea
                value={input}
                onChange={handleInputChange}
                placeholder="Send a message..."
                className="min-h-[60px] w-full resize-none bg-background dark:bg-gray-800 border border-border dark:border-gray-700 rounded-lg pr-12 focus:outline-none focus:ring-2 focus:ring-primary transition-colors"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
              />
              {isLoading ? (
                <Button
                  type="button"
                  size="icon"
                  onClick={() => stop && stop()}
                  className="absolute right-2 top-1/2 -translate-y-1/2 shadow-md hover:shadow-lg transition-shadow"
                >
                  <X className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="submit"
                  size="icon"
                  disabled={isLoading || !input.trim()}
                  className="absolute right-2 top-1/2 -translate-y-1/2 shadow-md hover:shadow-lg transition-shadow"
                >
                  <Send className="h-4 w-4" />
                </Button>
              )}
            </form>
            {isLoading && (
              <p className="text-xs text-muted-foreground mt-2 text-center">
                Press Esc to cancel the response
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
