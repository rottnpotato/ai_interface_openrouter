// Import required libraries
import { createParser } from 'eventsource-parser';
import { OpenAI } from 'openai';

// Allow streaming responses up to 30 seconds
export const maxDuration = 30;

// Interface for the event object from eventsource-parser
interface Event {
  type: string;
  data: string;
  id?: string;
  retry?: number;
}

// Create an OpenAI client
const createOpenAIClient = () => {
  // Make sure API key is set
  if (!process.env.OPENROUTER_API_KEY) {
    throw new Error("OPENROUTER_API_KEY is not set");
  }
  
  return new OpenAI({
    apiKey: process.env.OPENROUTER_API_KEY,
    baseURL: "https://openrouter.ai/api/v1",
  });
};

// Helper function to create a streaming response
async function createStreamingResponse(response: Response) {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  
  const stream = new ReadableStream({
    async start(controller) {
      // Fix type issues by using an object with onEvent method that matches the expected signature
      const parser = createParser({
        onEvent(event) {
          try {
            const data = JSON.parse(event.data);
            
            // Check if it's a "done" event or has no content
            if (data.done || !data.choices || !data.choices[0]?.delta?.content) {
              return;
            }
            
            // Extract the content and push it to the stream
            const text = data.choices[0].delta.content || "";
            controller.enqueue(encoder.encode(text));
          } catch (e) {
            console.error("Error parsing SSE:", e);
          }
        },
        onError(err) {
          console.error("Parser error:", err);
          controller.error(err);
        }
      });

      // Feed the parser with response chunks
      const reader = response.body?.getReader();
      if (!reader) {
        controller.close();
        return;
      }

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          
          const chunk = decoder.decode(value, { stream: true });
          parser.feed(chunk);
        }
      } catch (error) {
        console.error("Error reading stream:", error);
      } finally {
        controller.close();
        reader.releaseLock();
      }
    },
  });

  return stream;
}

interface ChatMessage {
  role: string;
  content: string;
}

export async function POST(req: Request) {
  try {
    const { messages, model } = await req.json();
    
    if (!process.env.OPENROUTER_API_KEY) {
      console.error("OPENROUTER_API_KEY is not set");
      return new Response(JSON.stringify({ error: "API key not configured" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }
    
    // Use the selected model or default
    const selectedModel = model || "google/gemini-2.0-pro-exp-02-05:free";
    console.log(`Using model: ${selectedModel}`);
    console.log(`Messages count: ${messages.length}`);
    
    // Format messages for OpenRouter
    const formattedMessages = messages.map((msg: ChatMessage) => ({
      role: msg.role,
      content: msg.content,
    }));
    
    // Call OpenRouter API directly without OpenAI client
    // This approach allows us to maintain compatibility with OpenRouter's API
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "HTTP-Referer": "https://vercel.com", // Required for OpenRouter
        "X-Title": "AI Chat Interface", // Optional
      },
      body: JSON.stringify({
        model: selectedModel,
        messages: formattedMessages,
        stream: true,
      }),
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenRouter API error:", errorText);
      return new Response(
        JSON.stringify({ error: `OpenRouter API error: ${response.status} ${response.statusText}` }),
        {
          status: response.status,
          headers: { "Content-Type": "application/json" },
        }
      );
    }
    
    // Create a stream from the response
    const stream = await createStreamingResponse(response);
    
    // Return the stream directly as a streaming response
    return new Response(stream);
  } catch (error) {
    console.error("Error in chat API:", error);
    return new Response(
      JSON.stringify({
        error: "An error occurred processing your request",
        details: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}

