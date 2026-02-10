"use client"

import type { MarketAsset } from "@/lib/types"
import { SparklineChart } from "./sparkline-chart"
import { Star, X, ArrowUpRight, ArrowDownRight } from "lucide-react"

interface WatchlistPanelProps {
  assets: MarketAsset[]
  watchlist: string[]
  onRemove: (symbol: string) => void
  onSelectAsset: (asset: MarketAsset) => void
}

export function WatchlistPanel({
  assets,
  watchlist,
  onRemove,
  onSelectAsset,
}: WatchlistPanelProps) {
  const watchedAssets = assets.filter((a) => watchlist.includes(a.symbol))

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border">
        <div className="flex items-center gap-2">
          <Star className="h-4 w-4 text-chart-4 fill-chart-4" />
          <h3 className="text-sm font-semibold text-foreground">Watchlist</h3>
        </div>
        <span className="text-xs text-muted-foreground">
          {watchedAssets.length} items
        </span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {watchedAssets.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground px-4">
            <Star className="h-8 w-8 mb-2 text-muted-foreground/30" />
            <p className="text-sm text-center">No items in watchlist</p>
            <p className="text-xs text-center mt-1">
              Click the star icon on any asset to add it
            </p>
          </div>
        ) : (
          watchedAssets.map((asset) => {
            const isGain = asset.change >= 0
            return (
              <div
                key={asset.symbol}
                className="flex items-center justify-between border-b border-border/50 px-4 py-2.5 hover:bg-secondary/30 transition-colors cursor-pointer group"
                onClick={() => onSelectAsset(asset)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") onSelectAsset(asset)
                }}
                role="button"
                tabIndex={0}
              >
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  {asset.image && (
                    <img
                      src={asset.image || "/placeholder.svg"}
                      alt={asset.name}
                      className="h-5 w-5 rounded-full flex-shrink-0"
                      crossOrigin="anonymous"
                    />
                  )}
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-medium text-foreground font-mono">
                      {asset.symbol}
                    </span>
                    <span className="text-[10px] text-muted-foreground truncate">
                      {asset.name}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <SparklineChart
                    data={asset.sparkline}
                    width={50}
                    height={18}
                  />
                  <div className="flex flex-col items-end">
                    <span className="text-xs font-medium text-foreground font-mono">
                      {asset.price.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                    <span
                      className={`flex items-center gap-0.5 text-[10px] font-mono font-medium ${isGain ? "text-gain" : "text-loss"}`}
                    >
                      {isGain ? (
                        <ArrowUpRight className="h-2.5 w-2.5" />
                      ) : (
                        <ArrowDownRight className="h-2.5 w-2.5" />
                      )}
                      {isGain ? "+" : ""}
                      {asset.change.toFixed(2)}%
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onRemove(asset.symbol)
                    }}
                    className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-loss transition-all ml-1"
                    aria-label={`Remove ${asset.symbol} from watchlist`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
