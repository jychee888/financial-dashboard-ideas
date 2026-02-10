import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"

const YAHOO_BASE = "https://query1.finance.yahoo.com/v8/finance/chart"
const YAHOO_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
}

// ─── CoinGecko: Crypto (real) ──────────────────────────────
interface CoinGeckoMarket {
  id: string
  symbol: string
  name: string
  current_price: number
  price_change_percentage_24h: number
  market_cap: number
  total_volume: number
  image: string
  sparkline_in_7d?: { price: number[] }
}

async function fetchCryptoData() {
  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=20&page=1&sparkline=true&price_change_percentage=24h",
      { next: { revalidate: 30 } },
    )
    if (!res.ok) throw new Error("CoinGecko API error")
    const data: CoinGeckoMarket[] = await res.json()
    return data.map((coin) => ({
      symbol: coin.symbol.toUpperCase(),
      name: coin.name,
      price: coin.current_price,
      change: coin.price_change_percentage_24h ?? 0,
      volume: coin.total_volume,
      marketCap: coin.market_cap,
      image: coin.image,
      sparkline: coin.sparkline_in_7d?.price || [],
      market: "crypto" as const,
    }))
  } catch (e) {
    console.error("[v0] CoinGecko fetch failed:", e)
    return []
  }
}

// ─── Yahoo Finance: US Stocks (real) ──────────────────────────
const US_SYMBOLS = [
  "AAPL",
  "MSFT",
  "NVDA",
  "GOOGL",
  "AMZN",
  "META",
  "TSLA",
  "TSM",
  "AVGO",
  "AMD",
]

async function fetchYahooQuote(symbol: string) {
  try {
    const res = await fetch(
      `${YAHOO_BASE}/${symbol}?range=5d&interval=1d`,
      { headers: YAHOO_HEADERS, next: { revalidate: 30 } },
    )
    if (!res.ok) return null
    const data = await res.json()
    const result = data?.chart?.result?.[0]
    if (!result) return null

    const meta = result.meta
    const quote = result.indicators?.quote?.[0]
    const closes = quote?.close?.filter((v: number | null) => v !== null) || []
    const volumes = quote?.volume?.filter((v: number | null) => v !== null) || []

    const currentPrice = meta.regularMarketPrice
    const previousClose = meta.chartPreviousClose || meta.previousClose
    const change = previousClose
      ? ((currentPrice - previousClose) / previousClose) * 100
      : 0
    const totalVolume = volumes.length > 0 ? volumes[volumes.length - 1] : 0

    return {
      symbol,
      name: meta.shortName || meta.longName || symbol,
      price: currentPrice,
      change: Number(change.toFixed(2)),
      volume: totalVolume,
      marketCap: 0,
      image: "",
      sparkline: closes,
      market: "us" as const,
    }
  } catch (e) {
    console.error(`[v0] Yahoo quote failed for ${symbol}:`, e)
    return null
  }
}

async function fetchUSStocks() {
  const results = await Promise.allSettled(
    US_SYMBOLS.map((s) => fetchYahooQuote(s)),
  )
  return results
    .map((r) => (r.status === "fulfilled" ? r.value : null))
    .filter(Boolean) as Array<{
    symbol: string
    name: string
    price: number
    change: number
    volume: number
    marketCap: number
    image: string
    sparkline: number[]
    market: "us"
  }>
}

// ─── Yahoo Finance: Taiwan Stocks via .TW suffix (real) ─────────
const TW_SYMBOLS = [
  { yahoo: "2330.TW", name: "台積電" },
  { yahoo: "2317.TW", name: "鴻海" },
  { yahoo: "2454.TW", name: "聯發科" },
  { yahoo: "2308.TW", name: "台達電" },
  { yahoo: "2382.TW", name: "廣達" },
  { yahoo: "2881.TW", name: "富邦金" },
  { yahoo: "2891.TW", name: "中信金" },
  { yahoo: "3711.TW", name: "日月光投控" },
  { yahoo: "2303.TW", name: "聯電" },
  { yahoo: "2412.TW", name: "中華電" },
]

async function fetchTWStocks() {
  const results = await Promise.allSettled(
    TW_SYMBOLS.map(async (stock) => {
      const result = await fetchYahooQuote(stock.yahoo)
      if (result) {
        return { ...result, name: stock.name, symbol: stock.yahoo, market: "tw" as const }
      }
      return null
    }),
  )
  return results
    .map((r) => (r.status === "fulfilled" ? r.value : null))
    .filter(Boolean) as Array<{
    symbol: string
    name: string
    price: number
    change: number
    volume: number
    marketCap: number
    image: string
    sparkline: number[]
    market: "tw"
  }>
}

// ─── HexaRate: Forex (real) ──────────────────────────────────
const FOREX_PAIRS = [
  { symbol: "USD/TWD", name: "美元/台幣", base: "USD", target: "TWD" },
  { symbol: "USD/JPY", name: "美元/日圓", base: "USD", target: "JPY" },
  { symbol: "EUR/USD", name: "歐元/美元", base: "EUR", target: "USD" },
  { symbol: "GBP/USD", name: "英鎊/美元", base: "GBP", target: "USD" },
  { symbol: "USD/CNY", name: "美元/人民幣", base: "USD", target: "CNY" },
  { symbol: "USD/KRW", name: "美元/韓元", base: "USD", target: "KRW" },
  { symbol: "AUD/USD", name: "澳幣/美元", base: "AUD", target: "USD" },
  { symbol: "USD/SGD", name: "美元/新幣", base: "USD", target: "SGD" },
]

async function fetchForexData() {
  const results = await Promise.allSettled(
    FOREX_PAIRS.map(async (pair) => {
      try {
        const res = await fetch(
          `https://hexarate.paikama.co/api/rates/${pair.base}/${pair.target}/latest`,
          { next: { revalidate: 60 } },
        )
        if (!res.ok) throw new Error("HexaRate API error")
        const data = await res.json()
        const rate = data?.data?.mid

        // Get yesterday's rate for change calculation
        const yesterday = new Date()
        yesterday.setDate(yesterday.getDate() - 1)
        const dateStr = yesterday.toISOString().split("T")[0]
        const histRes = await fetch(
          `https://hexarate.paikama.co/api/rates/${pair.base}/${pair.target}/${dateStr}`,
          { next: { revalidate: 3600 } },
        )
        let change = 0
        if (histRes.ok) {
          const histData = await histRes.json()
          const prevRate = histData?.data?.mid
          if (prevRate && rate) {
            change = ((rate - prevRate) / prevRate) * 100
          }
        }

        return {
          symbol: pair.symbol,
          name: pair.name,
          price: rate,
          change: Number(change.toFixed(4)),
          volume: 0,
          marketCap: 0,
          image: "",
          sparkline: [] as number[],
          market: "forex" as const,
        }
      } catch (e) {
        console.error(`[v0] Forex fetch failed for ${pair.symbol}:`, e)
        return null
      }
    }),
  )

  return results
    .map((r) => (r.status === "fulfilled" ? r.value : null))
    .filter(Boolean) as Array<{
    symbol: string
    name: string
    price: number
    change: number
    volume: number
    marketCap: number
    image: string
    sparkline: number[]
    market: "forex"
  }>
}

// ─── Yahoo Finance: Global Indices (real) ────────────────────
const INDEX_SYMBOLS = [
  { yahoo: "^TWII", name: "加權指數", display: "TAIEX" },
  { yahoo: "^GSPC", name: "標普 500", display: "S&P 500" },
  { yahoo: "^IXIC", name: "那斯達克", display: "NASDAQ" },
  { yahoo: "^DJI", name: "道瓊工業", display: "DOW" },
  { yahoo: "^N225", name: "日經 225", display: "NIKKEI" },
  { yahoo: "^HSI", name: "恒生指數", display: "HSI" },
]

async function fetchIndices() {
  const results = await Promise.allSettled(
    INDEX_SYMBOLS.map(async (idx) => {
      try {
        const res = await fetch(
          `${YAHOO_BASE}/${encodeURIComponent(idx.yahoo)}?range=2d&interval=1d`,
          { headers: YAHOO_HEADERS, next: { revalidate: 60 } },
        )
        if (!res.ok) return null
        const data = await res.json()
        const result = data?.chart?.result?.[0]
        if (!result) return null

        const meta = result.meta
        const currentPrice = meta.regularMarketPrice
        const previousClose = meta.chartPreviousClose || meta.previousClose
        const change = previousClose
          ? ((currentPrice - previousClose) / previousClose) * 100
          : 0

        return {
          symbol: idx.display,
          name: idx.name,
          price: currentPrice,
          change: Number(change.toFixed(2)),
        }
      } catch (e) {
        console.error(`[v0] Index fetch failed for ${idx.yahoo}:`, e)
        return null
      }
    }),
  )

  return results
    .map((r) => (r.status === "fulfilled" ? r.value : null))
    .filter(Boolean) as Array<{
    symbol: string
    name: string
    price: number
    change: number
  }>
}

// ─── Main GET Handler ────────────────────────────────────────
export async function GET() {
  const [crypto, forex, usStocks, twStocks, indices] = await Promise.all([
    fetchCryptoData(),
    fetchForexData(),
    fetchUSStocks(),
    fetchTWStocks(),
    fetchIndices(),
  ])

  return NextResponse.json({
    indices,
    crypto,
    forex,
    twStocks,
    usStocks,
    lastUpdated: new Date().toISOString(),
  })
}
