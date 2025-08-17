export interface CodeBlock {
  id: string
  language: string
  code: string
}

export function extractCodeBlocks(content: string): CodeBlock[] {
  const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g
  const codeBlocks: CodeBlock[] = []
  let match
  let counter = 0

  while ((match = codeBlockRegex.exec(content)) !== null) {
    const language = match[1] || "text"
    const code = match[2]

    codeBlocks.push({
      id: `code-block-${counter}`,
      language,
      code,
    })

    counter++
  }

  return codeBlocks
}

