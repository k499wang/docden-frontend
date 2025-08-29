"use client"

import { VolumeX } from "lucide-react"

type RawItem = {
  id?: number
  type: "pronunciation" | "punctuation" | string
  start_time?: string
  end_time?: string
  alternatives?: { content: string; confidence?: string }[]
}

interface TranscriptFullTextProps {
  transcript: any
}

export function TranscriptFullText({ transcript }: TranscriptFullTextProps) {
  const items: RawItem[] = (transcript?.raw_json?.results?.items as RawItem[]) || []

  if (!items.length) {
    return (
      <div className="text-center py-12 px-4">
        <div className="p-4 bg-slate-100 rounded-full w-fit mx-auto mb-4">
          <VolumeX className="h-8 w-8 text-slate-400" />
        </div>
        <div className="text-sm font-medium text-slate-600 mb-2">Complete transcript unavailable</div>
        <div className="text-xs text-slate-400">
          {transcript ? "Missing transcription data" : "No transcript selected"}
        </div>
      </div>
    )
  }

  // Reconstruct the full text from the word items
  const fullText = items
    .map((item) => {
      const alt = item.alternatives?.[0]
      const content = alt?.content ?? ""

      // Handle punctuation - don't add spaces before punctuation
      if (item.type === "punctuation") {
        return content
      }

      return content
    })
    .join(" ")
    .replace(/\s+([,.!?;:])/g, "$1") // Remove spaces before punctuation
    .trim()

  return (
    <div className="max-h-96 overflow-y-auto">
      <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap font-medium">
        {fullText || <div className="text-center py-8 text-slate-500 italic">No transcript text available</div>}
      </div>
    </div>
  )
}
