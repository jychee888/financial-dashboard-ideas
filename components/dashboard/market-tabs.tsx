"use client"

import React from "react"

import type { MarketTab } from "@/lib/types"
import {
  BarChart3,
  Globe,
  CircleDollarSign,
  Bitcoin,
  ArrowRightLeft,
} from "lucide-react"

const tabs: { key: MarketTab; label: string; icon: React.ReactNode }[] = [
  {
    key: "overview",
    label: "Overview",
    icon: <BarChart3 className="h-3.5 w-3.5" />,
  },
  {
    key: "tw",
    label: "Taiwan",
    icon: <Globe className="h-3.5 w-3.5" />,
  },
  {
    key: "us",
    label: "US",
    icon: <CircleDollarSign className="h-3.5 w-3.5" />,
  },
  {
    key: "crypto",
    label: "Crypto",
    icon: <Bitcoin className="h-3.5 w-3.5" />,
  },
  {
    key: "forex",
    label: "Forex",
    icon: <ArrowRightLeft className="h-3.5 w-3.5" />,
  },
]

interface MarketTabsProps {
  activeTab: MarketTab
  onTabChange: (tab: MarketTab) => void
}

export function MarketTabs({ activeTab, onTabChange }: MarketTabsProps) {
  return (
    <div className="flex items-center gap-0.5 border-b border-border px-4 bg-card">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          onClick={() => onTabChange(tab.key)}
          className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors border-b-2 ${
            activeTab === tab.key
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          {tab.icon}
          {tab.label}
        </button>
      ))}
    </div>
  )
}
