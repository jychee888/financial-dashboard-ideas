"use client"

import {
  Activity,
  Search,
  Bell,
  Star,
  TrendingUp,
  RefreshCw,
} from "lucide-react"
import { useState } from "react"

interface HeaderProps {
  lastUpdated: string | undefined
  onRefresh: () => void
  onSearch: (query: string) => void
}

export function DashboardHeader({
  lastUpdated,
  onRefresh,
  onSearch,
}: HeaderProps) {
  const [searchQuery, setSearchQuery] = useState("")

  const formattedTime = lastUpdated
    ? new Date(lastUpdated).toLocaleTimeString("zh-TW", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "--:--:--"

  return (
    <header className="flex items-center justify-between border-b border-border px-4 py-2.5">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-primary" />
          <h1 className="text-lg font-bold text-foreground tracking-tight">
            FinScope
          </h1>
        </div>
        <span className="text-xs text-muted-foreground hidden sm:inline">
          Global Market Dashboard
        </span>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative hidden md:block">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search symbol..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              onSearch(e.target.value)
            }}
            className="h-8 w-52 rounded-md border border-border bg-secondary pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="flex h-8 items-center gap-1.5 rounded-md border border-border bg-secondary px-2.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Refresh</span>
        </button>

        <div className="flex items-center gap-1 text-xs text-muted-foreground font-mono">
          <div className="h-1.5 w-1.5 rounded-full bg-gain animate-pulse" />
          <span className="hidden lg:inline">{formattedTime}</span>
        </div>

        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Watchlist"
        >
          <Star className="h-4 w-4" />
        </button>

        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Alerts"
        >
          <Bell className="h-4 w-4" />
        </button>

        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Market status"
        >
          <TrendingUp className="h-4 w-4" />
        </button>
      </div>
    </header>
  )
}
