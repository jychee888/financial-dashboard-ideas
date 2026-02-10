"use client"

import type { MarketAsset, MarketIndex } from "@/lib/types"
import {
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  TrendingDown,
} from "lucide-react"
import { SparklineChart } from "./sparkline-chart"

function formatNumber(num: number, decimals = 2) {
  return num.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

interface MarketOverviewProps {
  indices: MarketIndex[]
  topGainers: MarketAsset[]
  topLosers: MarketAsset[]
}

export function MarketOverview({
  indices,
  topGainers,
  topLosers,
}: MarketOverviewProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 p-4">
      {/* Global Indices */}
      <div className="lg:col-span-1 rounded-lg border border-border bg-card p-4">
        <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-primary" />
          Global Indices
        </h3>
        <div className="flex flex-col gap-2">
          {indices.map((idx) => {
            const isGain = idx.change >= 0
            return (
              <div
                key={idx.symbol}
                className="flex items-center justify-between rounded-md bg-secondary/50 px-3 py-2.5"
              >
                <div className="flex flex-col">
                  <span className="text-xs font-medium text-foreground">
                    {idx.name}
                  </span>
                  <span className="text-xs text-muted-foreground font-mono">
                    {idx.symbol}
                  </span>
                </div>
                <div className="flex flex-col items-end">
                  <span className="text-sm font-semibold text-foreground font-mono">
                    {formatNumber(idx.price)}
                  </span>
                  <span
                    className={`flex items-center gap-0.5 text-xs font-mono font-medium ${isGain ? "text-gain" : "text-loss"}`}
                  >
                    {isGain ? (
                      <ArrowUpRight className="h-3 w-3" />
                    ) : (
                      <ArrowDownRight className="h-3 w-3" />
                    )}
                    {isGain ? "+" : ""}
                    {formatNumber(idx.change)}%
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Top Gainers */}
      <div className="rounded-lg border border-border bg-card p-4">
        <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-gain" />
          Top Gainers
        </h3>
        <div className="flex flex-col gap-1.5">
          {topGainers.slice(0, 6).map((asset) => (
            <div
              key={asset.symbol}
              className="flex items-center justify-between rounded-md bg-secondary/50 px-3 py-2"
            >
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
                  <span className="text-xs font-medium text-foreground font-mono">
                    {asset.symbol}
                  </span>
                  <span className="text-xs text-muted-foreground truncate max-w-20">
                    {asset.name}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <SparklineChart
                  data={asset.sparkline}
                  width={60}
                  height={20}
                  color="hsl(var(--gain))"
                />
                <span className="text-xs font-mono font-semibold text-gain min-w-14 text-right">
                  +{asset.change.toFixed(2)}%
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Top Losers */}
      <div className="rounded-lg border border-border bg-card p-4">
        <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
          <TrendingDown className="h-4 w-4 text-loss" />
          Top Losers
        </h3>
        <div className="flex flex-col gap-1.5">
          {topLosers.slice(0, 6).map((asset) => (
            <div
              key={asset.symbol}
              className="flex items-center justify-between rounded-md bg-secondary/50 px-3 py-2"
            >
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
                  <span className="text-xs font-medium text-foreground font-mono">
                    {asset.symbol}
                  </span>
                  <span className="text-xs text-muted-foreground truncate max-w-20">
                    {asset.name}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <SparklineChart
                  data={asset.sparkline}
                  width={60}
                  height={20}
                  color="hsl(var(--loss))"
                />
                <span className="text-xs font-mono font-semibold text-loss min-w-14 text-right">
                  {asset.change.toFixed(2)}%
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
