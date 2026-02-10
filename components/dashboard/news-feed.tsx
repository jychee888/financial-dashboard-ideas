"use client"

import type { NewsItem } from "@/lib/types"
import { Newspaper, Clock, ExternalLink } from "lucide-react"

const categoryColors: Record<string, string> = {
  "台股": "bg-chart-4/20 text-chart-4",
  "美股": "bg-primary/20 text-primary",
  "加密貨幣": "bg-gain/20 text-gain",
  "外匯": "bg-chart-5/20 text-chart-5",
}

export function NewsFeed({
  news,
  isLoading,
}: {
  news: NewsItem[]
  isLoading: boolean
}) {
  if (isLoading) {
    return (
      <div className="flex flex-col gap-3 p-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={`skeleton-${i}`}
            className="animate-pulse rounded-lg bg-secondary/50 h-20"
          />
        ))}
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border">
        <Newspaper className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold text-foreground">Market News</h3>
      </div>

      <div className="flex-1 overflow-y-auto">
        {news.map((item) => (
          <article
            key={item.id}
            className="border-b border-border/50 px-4 py-3 hover:bg-secondary/30 transition-colors cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium ${categoryColors[item.category] || "bg-secondary text-muted-foreground"}`}
                  >
                    {item.category}
                  </span>
                  <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Clock className="h-2.5 w-2.5" />
                    {item.time}
                  </span>
                </div>
                <h4 className="text-sm font-medium text-foreground leading-snug mb-1 line-clamp-2 group-hover:text-primary transition-colors">
                  {item.title}
                </h4>
                <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                  {item.summary}
                </p>
                <span className="text-[10px] text-muted-foreground mt-1 inline-block">
                  {item.source}
                </span>
              </div>
              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground/30 group-hover:text-muted-foreground transition-colors mt-1 flex-shrink-0" />
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
