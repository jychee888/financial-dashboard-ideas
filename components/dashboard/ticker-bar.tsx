"use client"

import type { MarketIndex } from "@/lib/types"

function formatNumber(num: number, decimals = 2) {
  return num.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

export function TickerBar({ indices }: { indices: MarketIndex[] }) {
  if (!indices?.length) return null

  return (
    <div className="flex items-center gap-0 overflow-x-auto border-b border-border bg-card scrollbar-hide">
      {indices.map((idx) => {
        const isGain = idx.change >= 0
        return (
          <div
            key={idx.symbol}
            className="flex items-center gap-3 border-r border-border px-4 py-2 min-w-fit"
          >
            <div className="flex flex-col">
              <span className="text-xs text-muted-foreground">
                {idx.name}
              </span>
              <span className="text-xs font-medium text-foreground font-mono">
                {idx.symbol}
              </span>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-sm font-semibold text-foreground font-mono">
                {formatNumber(idx.price)}
              </span>
              <span
                className={`text-xs font-mono font-medium ${isGain ? "text-gain" : "text-loss"}`}
              >
                {isGain ? "+" : ""}
                {formatNumber(idx.change)}%
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
