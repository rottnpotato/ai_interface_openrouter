"use client"

import { useState, useEffect } from "react"

export function useModelSelection(defaultModel = "anthropic/claude-3.5-sonnet") {
  const [selectedModel, setSelectedModel] = useState<string>(defaultModel)

  // Load the selected model from localStorage on component mount
  useEffect(() => {
    const savedModel = localStorage.getItem("selectedModel")
    if (savedModel) {
      setSelectedModel(savedModel)
    }
  }, [])

  // Save the selected model to localStorage whenever it changes
  const handleModelChange = (model: string) => {
    setSelectedModel(model)
    localStorage.setItem("selectedModel", model)
  }

  return { selectedModel, handleModelChange }
}

