"use client"

import { Check, ChevronsUpDown } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

const models = [
  {
    label: "Google: Gemini 2.0 Pro (free)",
    value: "google/gemini-2.0-pro-exp-02-05:free",
  },
  {
    label: "Google: Gemini Flash 2.0 (free)",
    value: "google/gemini-2.0-flash-exp:free",
  },
  {
    label: "DeepSeek: R1 Distill Llama 70B (free)",
    value: "deepseek/deepseek-r1-distill-llama-70b:free",
  },
  {
    label: "DeepSeek: R1 (free)",
    value: "deepseek/deepseek-r1:free",
  },
  {
    label: "Qwen: QwQ 32B (free)",
    value: "qwen/qwq-32b:free",
  },
  {
    label: "Mistral: Mistral Large 2 (free)",
    value: "mistralai/mistral-large-2:free",
  },
  {
    label: "Google: Gemma 3 27B (free)",
    value: "google/gemma-3-27b-it:free",
  },
]

interface ModelSelectorProps {
  selectedModel: string
  onModelChange: (model: string) => void
}

export function ModelSelector({ selectedModel, onModelChange }: ModelSelectorProps) {
  const [open, setOpen] = useState(false)

  // Find the selected model in the list or use the first one
  const currentModel = models.find((m) => m.value === selectedModel) || models[0]

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between">
          {currentModel.label}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-full p-0">
        <Command>
          <CommandInput placeholder="Search models..." />
          <CommandList>
            <CommandEmpty>No model found.</CommandEmpty>
            <CommandGroup>
              {models.map((model) => (
                <CommandItem
                  key={model.value}
                  value={model.value}
                  onSelect={() => {
                    onModelChange(model.value)
                    setOpen(false)
                  }}
                >
                  <Check className={cn("mr-2 h-4 w-4", selectedModel === model.value ? "opacity-100" : "opacity-0")} />
                  {model.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

