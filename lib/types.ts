export interface MarketAsset {
  symbol: string
  name: string
  price: number
  change: number
  volume: number
  marketCap: number
  image: string
  sparkline: number[]
  market: "tw" | "us" | "crypto" | "forex"
}

export interface MarketIndex {
  symbol: string
  name: string
  price: number
  change: number
}

export interface NewsItem {
  id: number
  title: string
  source: string
  time: string
  category: string
  summary: string
}

export interface MarketData {
  indices: MarketIndex[]
  crypto: MarketAsset[]
  forex: MarketAsset[]
  twStocks: MarketAsset[]
  usStocks: MarketAsset[]
  lastUpdated: string
}

export type MarketTab = "overview" | "tw" | "us" | "crypto" | "forex"
