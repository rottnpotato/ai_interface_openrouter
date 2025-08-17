export async function GET() {
  const apiKey = process.env.OPENROUTER_API_KEY

  return Response.json({
    hasKey: !!apiKey,
  })
}

