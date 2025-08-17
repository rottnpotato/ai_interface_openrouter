"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Copy, Check } from "lucide-react"

interface CodeArtifactProps {
  code: string
  language?: string
}

export function CodeArtifact({ code, language }: CodeArtifactProps) {
  const [copied, setCopied] = useState(false)

  const copyToClipboard = async () => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="relative group">
      <pre className="relative mt-4 overflow-hidden rounded-lg border bg-muted/50 p-4 font-mono text-sm">
        {language && (
          <div className="absolute top-3 right-12 text-xs text-muted-foreground px-2 py-1 rounded bg-muted">
            {language}
          </div>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-2 right-2 h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={copyToClipboard}
        >
          {copied ? (
            <Check className="h-4 w-4 text-green-500" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
        </Button>
        <code className="grid">
          <span className="block">{code}</span>
        </code>
      </pre>
    </div>
  )
}

