"use client"

import type { MarketAsset } from "@/lib/types"
import { SparklineChart } from "./sparkline-chart"
import {
  ArrowUpRight,
  ArrowDownRight,
  Star,
} from "lucide-react"
import { useState } from "react"

function formatPrice(price: number, market: string) {
  if (market === "crypto") {
    if (price >= 1000) return price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    if (price >= 1) return price.toFixed(4)
    return price.toFixed(6)
  }
  if (market === "forex") return price.toFixed(4)
  return price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function formatVolume(vol: number) {
  if (vol >= 1_000_000_000) return `${(vol / 1_000_000_000).toFixed(2)}B`
  if (vol >= 1_000_000) return `${(vol / 1_000_000).toFixed(2)}M`
  if (vol >= 1_000) return `${(vol / 1_000).toFixed(1)}K`
  return vol.toString()
}

function formatMarketCap(cap: number) {
  if (cap >= 1_000_000_000_000) return `$${(cap / 1_000_000_000_000).toFixed(2)}T`
  if (cap >= 1_000_000_000) return `$${(cap / 1_000_000_000).toFixed(2)}B`
  if (cap >= 1_000_000) return `$${(cap / 1_000_000).toFixed(2)}M`
  return `$${cap.toLocaleString()}`
}

interface QuoteTableProps {
  assets: MarketAsset[]
  title: string
  onSelectAsset?: (asset: MarketAsset) => void
  watchlist: string[]
  onToggleWatchlist: (symbol: string) => void
}

export function QuoteTable({
  assets,
  title,
  onSelectAsset,
  watchlist,
  onToggleWatchlist,
}: QuoteTableProps) {
  const [sortBy, setSortBy] = useState<"change" | "volume" | "marketCap">("change")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc")

  const handleSort = (key: "change" | "volume" | "marketCap") => {
    if (sortBy === key) {
      setSortDir(sortDir === "asc" ? "desc" : "asc")
    } else {
      setSortBy(key)
      setSortDir("desc")
    }
  }

  const sorted = [...assets].sort((a, b) => {
    const mul = sortDir === "asc" ? 1 : -1
    return (a[sortBy] - b[sortBy]) * mul
  })

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <span className="text-xs text-muted-foreground">{assets.length} items</span>
      </div>

      <div className="overflow-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border text-xs text-muted-foreground">
              <th className="w-8 px-2 py-2 text-center">
                <Star className="h-3 w-3 mx-auto" />
              </th>
              <th className="px-3 py-2 text-left">Symbol</th>
              <th className="px-3 py-2 text-right">Price</th>
              <th
                className="px-3 py-2 text-right cursor-pointer hover:text-foreground transition-colors"
                onClick={() => handleSort("change")}
              >
                Change % {sortBy === "change" ? (sortDir === "desc" ? "\u2193" : "\u2191") : ""}
              </th>
              <th
                className="px-3 py-2 text-right cursor-pointer hover:text-foreground transition-colors hidden lg:table-cell"
                onClick={() => handleSort("volume")}
              >
                Volume {sortBy === "volume" ? (sortDir === "desc" ? "\u2193" : "\u2191") : ""}
              </th>
              <th
                className="px-3 py-2 text-right cursor-pointer hover:text-foreground transition-colors hidden xl:table-cell"
                onClick={() => handleSort("marketCap")}
              >
                Market Cap {sortBy === "marketCap" ? (sortDir === "desc" ? "\u2193" : "\u2191") : ""}
              </th>
              <th className="px-3 py-2 text-right hidden md:table-cell">7D Chart</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((asset) => {
              const isGain = asset.change >= 0
              const isWatched = watchlist.includes(asset.symbol)
              return (
                <tr
                  key={asset.symbol}
                  className="border-b border-border/50 hover:bg-secondary/50 transition-colors cursor-pointer group"
                  onClick={() => onSelectAsset?.(asset)}
                >
                  <td className="px-2 py-2 text-center">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onToggleWatchlist(asset.symbol)
                      }}
                      className={`transition-colors ${isWatched ? "text-chart-4" : "text-muted-foreground/30 hover:text-muted-foreground"}`}
                      aria-label={isWatched ? "Remove from watchlist" : "Add to watchlist"}
                    >
                      <Star className={`h-3.5 w-3.5 ${isWatched ? "fill-current" : ""}`} />
                    </button>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      {asset.image && (
                        <img
                          src={asset.image || "/placeholder.svg"}
                          alt={asset.name}
                          className="h-5 w-5 rounded-full"
                          crossOrigin="anonymous"
                        />
                      )}
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-foreground font-mono">
                          {asset.symbol}
                        </span>
                        <span className="text-xs text-muted-foreground truncate max-w-28">
                          {asset.name}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <span className="text-sm font-medium text-foreground font-mono">
                      {asset.market === "tw" ? "NT$" : asset.market === "forex" ? "" : "$"}
                      {formatPrice(asset.price, asset.market)}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <div className={`flex items-center justify-end gap-0.5 text-sm font-mono font-medium ${isGain ? "text-gain" : "text-loss"}`}>
                      {isGain ? (
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowDownRight className="h-3.5 w-3.5" />
                      )}
                      {isGain ? "+" : ""}
                      {asset.change.toFixed(2)}%
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right text-xs text-muted-foreground font-mono hidden lg:table-cell">
                    {asset.volume > 0 ? formatVolume(asset.volume) : "-"}
                  </td>
                  <td className="px-3 py-2 text-right text-xs text-muted-foreground font-mono hidden xl:table-cell">
                    {asset.marketCap > 0 ? formatMarketCap(asset.marketCap) : "-"}
                  </td>
                  <td className="px-3 py-2 text-right hidden md:table-cell">
                    <div className="flex justify-end">
                      <SparklineChart data={asset.sparkline} width={80} height={24} />
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
