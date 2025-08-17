"use client"
import { useState, useEffect } from "react"
import { Plus, Trash2, MessageSquare, X, PanelLeftClose, PanelLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { useIsMobile } from "@/hooks/use-mobile"

// Create a local storage key to remember sidebar state
const SIDEBAR_STATE_KEY = 'sidebar_collapsed';

interface Message {
  id: string
  role: string
  content: string
  createdAt: string
}

interface Conversation {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  messages: Message[]
}

export function ConversationSidebar({
  activeConversationId,
  onSelectConversation,
  onCreateConversation,
}: {
  activeConversationId?: string
  onSelectConversation: (id: string) => void
  onCreateConversation: () => void
}) {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [isOpen, setIsOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(SIDEBAR_STATE_KEY)
      return saved ? saved === 'true' : true
    }
    return true
  })
  const isMobile = useIsMobile()

  // Toggle sidebar and save state to localStorage
  const toggleSidebar = () => {
    const newState = !isOpen
    setIsOpen(newState)
    localStorage.setItem(SIDEBAR_STATE_KEY, String(newState))
  }

  // Load conversations from API
  useEffect(() => {
    const loadConversations = async () => {
      try {
        const response = await fetch('/api/conversations')
        const data = await response.json()
        setConversations(data)
      } catch (error) {
        console.error('Error loading conversations:', error)
      }
    }

    loadConversations()
    // Set up polling for updates every 5 seconds
    const interval = setInterval(loadConversations, 5000)
    return () => clearInterval(interval)
  }, [])

  // Create a new conversation
  const handleCreateNewConversation = () => {
    onCreateConversation()
    if (isMobile) {
      setIsOpen(false)
    }
  }

  // Delete a conversation
  const handleDeleteConversation = async (id: string) => {
    try {
      await fetch(`/api/conversations/${id}`, {
        method: 'DELETE'
      })
      // After successful deletion, refresh the conversations list
      const response = await fetch('/api/conversations')
      const data = await response.json()
      setConversations(data)
      
      if (activeConversationId === id) {
        // If we deleted the active conversation, create a new one
        onCreateConversation()
      }
    } catch (error) {
      console.error('Error deleting conversation:', error)
    }
  }

  // Format date to readable string
  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric'
    }).format(date)
  }

  return (
    <>
      <Button 
        variant="ghost" 
        size="icon" 
        className={`${isMobile 
          ? "fixed top-4 left-4 z-50" 
          : "fixed left-4 top-1/2 -translate-y-1/2 z-50"} 
          md:hidden hover:bg-muted`}
        onClick={toggleSidebar}
        data-sidebar-toggle="true"
      >
        {isOpen ? <X className="h-4 w-4" /> : <PanelLeft className="h-4 w-4" />}
      </Button>

      <div className={`
        fixed top-0 left-0 z-40 h-full
        transition-transform duration-300 ease-in-out
        bg-card border-r
        ${isOpen ? "translate-x-0" : "-translate-x-full"}
        ${isMobile ? "w-80" : "w-64"}
        md:translate-x-0
      `}>
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between p-4 border-b">
            <h2 className="font-semibold">Conversations</h2>
            <div className="flex items-center gap-2">
              <Button 
                variant="ghost" 
                size="icon"
                className="md:hidden"
                onClick={toggleSidebar}
              >
                <X className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleCreateNewConversation}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <ScrollArea className="flex-1 p-2">
            <div className="space-y-2">
              {conversations.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-32 text-center">
                  <MessageSquare className="h-8 w-8 mb-2 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">No conversations yet</p>
                  <Button 
                    onClick={handleCreateNewConversation} 
                    variant="outline" 
                    size="sm"
                    className="mt-4"
                  >
                    Start a new conversation
                  </Button>
                </div>
              ) : (
                conversations.map((conversation) => (
                  <div key={conversation.id} className="relative group">
                    <button
                      onClick={() => {
                        onSelectConversation(conversation.id)
                        if (isMobile) setIsOpen(false)
                      }}
                      className={`
                        w-full text-left px-3 py-2 rounded-lg text-sm
                        transition-colors relative group
                        hover:bg-accent hover:text-accent-foreground
                        ${activeConversationId === conversation.id
                          ? "bg-accent/80 text-accent-foreground"
                          : ""
                        }
                      `}
                    >
                      <div className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4 shrink-0 opacity-70" />
                        <div className="truncate flex-1">{conversation.title}</div>
                        <time className="text-[10px] text-muted-foreground shrink-0">
                          {formatDate(conversation.updatedAt)}
                        </time>
                      </div>
                    </button>

                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 
                            group-hover:opacity-100 transition-opacity h-7 w-7"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete Conversation</AlertDialogTitle>
                          <AlertDialogDescription>
                            Are you sure you want to delete this conversation? This action cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction 
                            onClick={() => handleDeleteConversation(conversation.id)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </div>
      </div>
    </>
  )
}

