"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

export function AddEnvironmentVariables() {
  const [apiKey, setApiKey] = useState("")

  const handleApiKeyChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setApiKey(event.target.value)
  }

  const handleSubmit = async () => {
    try {
      const response = await fetch("/api/set-api-key", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ apiKey }),
      })

      if (response.ok) {
        alert("API key set successfully!")
        window.location.reload()
      } else {
        alert("Failed to set API key.")
      }
    } catch (error) {
      console.error("Error setting API key:", error)
      alert("An error occurred while setting the API key.")
    }
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <CardTitle>Set OpenRouter API Key</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <Input
              type="password"
              placeholder="Enter your OpenRouter API key"
              value={apiKey}
              onChange={handleApiKeyChange}
            />
          </div>
          <Button onClick={handleSubmit}>Set API Key</Button>
        </CardContent>
      </Card>
    </div>
  )
}

