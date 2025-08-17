import { useState, useCallback, useRef, useEffect } from 'react';

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface UseChatOptions {
  api: string;
  id?: string;
  initialMessages?: Message[];
  body?: Record<string, unknown>;
  onFinish?: (message: Message) => void;
  onError?: (error: Error) => void;
}

export function useCustomChat({
  api,
  id,
  initialMessages = [],
  body,
  onFinish,
  onError,
}: UseChatOptions) {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  
  // Generate a unique message ID
  const generateId = () => {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
  };

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
  }, []);

  const handleSubmit = useCallback(async (e?: React.FormEvent) => {
    e?.preventDefault();
    
    if (!input.trim() || isLoading) return;
    
    // Add user message to state
    const userMessage: Message = {
      id: generateId(),
      role: 'user',
      content: input,
    };
    
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setIsLoading(true);
    setInput('');
    setError(null);
    
    // Cancel previous request if any
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    
    // Create a new abort controller
    abortControllerRef.current = new AbortController();
    
    try {
      const response = await fetch(api, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: newMessages,
          ...body,
        }),
        signal: abortControllerRef.current.signal,
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      
      if (!response.body) {
        throw new Error('Response body is null');
      }
      
      // Handle streaming response
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantMessageContent = '';
      
      const assistantMessage: Message = {
        id: generateId(),
        role: 'assistant',
        content: '',
      };
      
      setMessages([...newMessages, assistantMessage]);
      
      while (true) {
        const { done, value } = await reader.read();
        
        if (done) {
          break;
        }
        
        // Decode the chunk and add it to our message
        const chunk = decoder.decode(value, { stream: true });
        assistantMessageContent += chunk;
        
        // Update the assistant message with the new content
        setMessages(messages => {
          const lastMessage = messages[messages.length - 1];
          if (lastMessage.role === 'assistant') {
            return [
              ...messages.slice(0, -1),
              { ...lastMessage, content: assistantMessageContent }
            ];
          }
          return messages;
        });
      }
      
      // Create the final assistant message
      const finalAssistantMessage: Message = {
        ...assistantMessage,
        content: assistantMessageContent,
      };
      
      // Update state with the complete message
      setMessages(messages => {
        return [
          ...messages.slice(0, -1),
          finalAssistantMessage
        ];
      });
      
      // Call onFinish callback if provided
      if (onFinish) {
        onFinish(finalAssistantMessage);
      }
    } catch (err: any) {
      // Ignore abort errors as they are expected
      if (err.name === 'AbortError') {
        return;
      }
      
      console.error('Error in chat request:', err);
      setError(err);
      
      if (onError) {
        onError(err);
      }
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  }, [api, body, input, isLoading, messages, onError, onFinish]);

  // Helper function to reload the last user message
  const reload = useCallback(() => {
    // Find the last user message
    const lastUserMessageIndex = [...messages].reverse().findIndex(m => m.role === 'user');
    
    if (lastUserMessageIndex === -1) {
      return; // No user messages to reload
    }
    
    // Get the actual index in the original array
    const userMessageIndex = messages.length - 1 - lastUserMessageIndex;
    
    // Remove all messages after the last user message
    const truncatedMessages = messages.slice(0, userMessageIndex + 1);
    setMessages(truncatedMessages);
    
    // Simulate submitting the last user message again
    const lastUserMessage = messages[userMessageIndex];
    setInput(lastUserMessage.content);
    
    // Wait for the next tick to ensure state updates before submitting
    setTimeout(() => {
      setInput('');
      const newMessages = messages.slice(0, userMessageIndex);
      setMessages(newMessages);
      
      const userMessage = {
        id: generateId(),
        role: 'user' as const,
        content: lastUserMessage.content,
      };
      
      setMessages([...newMessages, userMessage]);
      
      // Make the API call with the new messages list
      fetch(api, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [...newMessages, userMessage],
          ...body,
        }),
      })
      .then(response => {
        if (!response.ok) throw new Error(`HTTP error! Status: ${response.status}`);
        return handleStreamingResponse(response, [...newMessages, userMessage]);
      })
      .catch(err => {
        console.error('Error in reload:', err);
        setError(err);
        if (onError) onError(err);
        setIsLoading(false);
      });
    }, 0);
    
    setIsLoading(true);
  }, [api, body, messages, onError]);
  
  // Helper function for streaming response handling
  const handleStreamingResponse = async (response: Response, currentMessages: Message[]) => {
    if (!response.body) {
      throw new Error('Response body is null');
    }
    
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let assistantMessageContent = '';
    
    const assistantMessage: Message = {
      id: generateId(),
      role: 'assistant',
      content: '',
    };
    
    setMessages([...currentMessages, assistantMessage]);
    
    try {
      while (true) {
        const { done, value } = await reader.read();
        
        if (done) {
          break;
        }
        
        const chunk = decoder.decode(value, { stream: true });
        assistantMessageContent += chunk;
        
        setMessages(messages => {
          const lastMessage = messages[messages.length - 1];
          if (lastMessage.role === 'assistant') {
            return [
              ...messages.slice(0, -1),
              { ...lastMessage, content: assistantMessageContent }
            ];
          }
          return messages;
        });
      }
      
      const finalAssistantMessage = {
        ...assistantMessage,
        content: assistantMessageContent,
      };
      
      setMessages(messages => [
        ...messages.slice(0, -1),
        finalAssistantMessage,
      ]);
      
      if (onFinish) {
        onFinish(finalAssistantMessage);
      }
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  // Load initial messages if ID changes
  useEffect(() => {
    if (initialMessages.length > 0) {
      setMessages(initialMessages);
    }
  }, [id]);
  
  return {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    isLoading,
    error,
    setMessages,
    reload,
  };
}