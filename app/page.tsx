"use client"

import { useState, useMemo, useCallback } from "react"
import { useMarketData, useNewsData } from "@/lib/use-market-data"
import type { MarketAsset, MarketTab } from "@/lib/types"

import { DashboardHeader } from "@/components/dashboard/header"
import { TickerBar } from "@/components/dashboard/ticker-bar"
import { MarketTabs } from "@/components/dashboard/market-tabs"
import { MarketOverview } from "@/components/dashboard/market-overview"
import { QuoteTable } from "@/components/dashboard/quote-table"
import { KlineChart } from "@/components/dashboard/kline-chart"
import { NewsFeed } from "@/components/dashboard/news-feed"
import { WatchlistPanel } from "@/components/dashboard/watchlist-panel"
import { DashboardSkeleton } from "@/components/dashboard/loading-skeleton"

export default function DashboardPage() {
  const { data, isLoading, refresh } = useMarketData()
  const { news, isLoading: newsLoading } = useNewsData()

  const [activeTab, setActiveTab] = useState<MarketTab>("overview")
  const [selectedAsset, setSelectedAsset] = useState<MarketAsset | null>(null)
  const [watchlist, setWatchlist] = useState<string[]>([
    "BTC",
    "ETH",
    "2330.TW",
    "AAPL",
    "NVDA",
  ])
  const [searchQuery, setSearchQuery] = useState("")
  const [rightPanel, setRightPanel] = useState<"news" | "watchlist">("news")

  const allAssets = useMemo(() => {
    if (!data) return []
    return [
      ...data.twStocks,
      ...data.usStocks,
      ...data.crypto,
      ...data.forex,
    ]
  }, [data])

  const topGainers = useMemo(() => {
    return [...allAssets]
      .filter((a) => a.sparkline.length > 0)
      .sort((a, b) => b.change - a.change)
      .slice(0, 6)
  }, [allAssets])

  const topLosers = useMemo(() => {
    return [...allAssets]
      .filter((a) => a.sparkline.length > 0)
      .sort((a, b) => a.change - b.change)
      .slice(0, 6)
  }, [allAssets])

  const filteredAssets = useMemo(() => {
    let assets: MarketAsset[] = []
    if (!data) return assets

    switch (activeTab) {
      case "tw":
        assets = data.twStocks
        break
      case "us":
        assets = data.usStocks
        break
      case "crypto":
        assets = data.crypto
        break
      case "forex":
        assets = data.forex
        break
      default:
        assets = allAssets
    }

    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      return assets.filter(
        (a) =>
          a.symbol.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q)
      )
    }

    return assets
  }, [data, activeTab, searchQuery, allAssets])

  const toggleWatchlist = useCallback((symbol: string) => {
    setWatchlist((prev) =>
      prev.includes(symbol)
        ? prev.filter((s) => s !== symbol)
        : [...prev, symbol]
    )
  }, [])

  const handleSelectAsset = useCallback((asset: MarketAsset) => {
    setSelectedAsset(asset)
  }, [])

  const tabTitles: Record<MarketTab, string> = {
    overview: "All Markets",
    tw: "Taiwan Stocks",
    us: "US Stocks",
    crypto: "Cryptocurrency",
    forex: "Forex",
  }

  if (isLoading) {
    return <DashboardSkeleton />
  }

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden">
      <DashboardHeader
        lastUpdated={data?.lastUpdated}
        onRefresh={() => refresh()}
        onSearch={setSearchQuery}
      />

      <TickerBar indices={data?.indices || []} />

      <MarketTabs activeTab={activeTab} onTabChange={setActiveTab} />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left: Main content area */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {activeTab === "overview" && !selectedAsset ? (
            <>
              <MarketOverview
                indices={data?.indices || []}
                topGainers={topGainers}
                topLosers={topLosers}
              />
              <div className="flex-1 overflow-auto border-t border-border">
                <QuoteTable
                  assets={filteredAssets}
                  title="All Markets"
                  onSelectAsset={handleSelectAsset}
                  watchlist={watchlist}
                  onToggleWatchlist={toggleWatchlist}
                />
              </div>
            </>
          ) : selectedAsset ? (
            <div className="flex flex-col flex-1 min-h-0">
              <div className="px-4 py-1.5 border-b border-border">
                <button
                  type="button"
                  onClick={() => setSelectedAsset(null)}
                  className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  {"< Back to "}{tabTitles[activeTab]}
                </button>
              </div>
              <div className="flex-1 min-h-0">
                <KlineChart asset={selectedAsset} />
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-auto">
              <QuoteTable
                assets={filteredAssets}
                title={tabTitles[activeTab]}
                onSelectAsset={handleSelectAsset}
                watchlist={watchlist}
                onToggleWatchlist={toggleWatchlist}
              />
            </div>
          )}
        </div>

        {/* Right Panel: News / Watchlist */}
        <div className="hidden lg:flex flex-col w-80 border-l border-border bg-card">
          <div className="flex border-b border-border">
            <button
              type="button"
              onClick={() => setRightPanel("news")}
              className={`flex-1 px-3 py-2 text-xs font-medium transition-colors border-b-2 ${
                rightPanel === "news"
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              News
            </button>
            <button
              type="button"
              onClick={() => setRightPanel("watchlist")}
              className={`flex-1 px-3 py-2 text-xs font-medium transition-colors border-b-2 ${
                rightPanel === "watchlist"
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {"Watchlist ("}{watchlist.length}{")"}
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden">
            {rightPanel === "news" ? (
              <NewsFeed news={news} isLoading={newsLoading} />
            ) : (
              <WatchlistPanel
                assets={allAssets}
                watchlist={watchlist}
                onRemove={toggleWatchlist}
                onSelectAsset={handleSelectAsset}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
