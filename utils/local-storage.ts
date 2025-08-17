import { v4 as uuidv4 } from "uuid"

export interface Message {
  id: string
  role: "user" | "assistant" | "system"
  content: string
  createdAt: string
}

export interface Conversation {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  messages: Message[]
}

// Get all conversations from localStorage
export function getConversations(): Conversation[] {
  if (typeof window === "undefined") return []

  try {
    const conversations = localStorage.getItem("conversations")
    return conversations ? JSON.parse(conversations) : []
  } catch (error) {
    console.error("Error getting conversations from localStorage:", error)
    return []
  }
}

// Get a specific conversation by ID
export function getConversation(id: string): Conversation | null {
  const conversations = getConversations()
  return conversations.find((conv) => conv.id === id) || null
}

// Create a new conversation
export function createConversation(title = "New Conversation"): Conversation {
  const conversations = getConversations()

  const newConversation: Conversation = {
    id: uuidv4(),
    title,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    messages: [],
  }

  localStorage.setItem("conversations", JSON.stringify([newConversation, ...conversations]))

  return newConversation
}

// Update a conversation's title
export function updateConversationTitle(id: string, title: string): void {
  const conversations = getConversations()
  const updatedConversations = conversations.map((conv) => {
    if (conv.id === id) {
      return {
        ...conv,
        title,
        updatedAt: new Date().toISOString(),
      }
    }
    return conv
  })

  localStorage.setItem("conversations", JSON.stringify(updatedConversations))
}

// Delete a conversation
export function deleteConversation(id: string): void {
  const conversations = getConversations()
  const updatedConversations = conversations.filter((conv) => conv.id !== id)

  localStorage.setItem("conversations", JSON.stringify(updatedConversations))
}

// Add a message to a conversation
export function addMessage(conversationId: string, role: "user" | "assistant" | "system", content: string): Message {
  const conversations = getConversations()

  const newMessage: Message = {
    id: uuidv4(),
    role,
    content,
    createdAt: new Date().toISOString(),
  }

  const updatedConversations = conversations.map((conv) => {
    if (conv.id === conversationId) {
      return {
        ...conv,
        messages: [...conv.messages, newMessage],
        updatedAt: new Date().toISOString(),
      }
    }
    return conv
  })

  localStorage.setItem("conversations", JSON.stringify(updatedConversations))

  return newMessage
}

// Get all messages for a conversation
export function getMessages(conversationId: string): Message[] {
  const conversation = getConversation(conversationId)
  return conversation ? conversation.messages : []
}

// Clear all conversations (for testing)
export function clearConversations(): void {
  localStorage.removeItem("conversations")
}

