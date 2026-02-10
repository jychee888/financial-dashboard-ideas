import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"

interface OhlcPoint {
  time: string
  open: number
  high: number
  low: number
  close: number
  volume: number
}

// ─── CoinGecko Mapping ──────────────────────────────────────
const cryptoIdMap: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  BNB: "binancecoin",
  SOL: "solana",
  XRP: "ripple",
  DOGE: "dogecoin",
  ADA: "cardano",
  AVAX: "avalanche-2",
  SHIB: "shiba-inu",
  DOT: "polkadot",
  LINK: "chainlink",
  TRX: "tron",
  MATIC: "matic-network",
  UNI: "uniswap",
  TON: "the-open-network",
  NEAR: "near",
  LTC: "litecoin",
  BCH: "bitcoin-cash",
  APT: "aptos",
  FIL: "filecoin",
  USDT: "tether",
  USDC: "usd-coin",
  STETH: "staked-ether",
  SUI: "sui",
  HBAR: "hedera-hashgraph",
}

// CoinGecko OHLC only supports: 1, 7, 14, 30, 90, 180, 365 days
// For 1D we use market_chart with hourly data instead
const cgDaysMap: Record<string, number | "max"> = {
  "1D": 1,
  "1W": 7,
  "1M": 30,
  "3M": 90,
  "6M": 180,
  "1Y": 365,
  "2Y": 730,
  "5Y": 1825,
  ALL: "max",
}

// ─── CoinGecko: Use market_chart for 1D (hourly), OHLC for longer ───
async function fetchCryptoOhlc(
  coinId: string,
  timeFrame: string,
): Promise<OhlcPoint[]> {
  const days = cgDaysMap[timeFrame] ?? 90

  try {
    if (timeFrame === "1D") {
      // For 1D, use market_chart which gives hourly granularity
      const res = await fetch(
        `https://api.coingecko.com/api/v3/coins/${coinId}/market_chart?vs_currency=usd&days=1`,
        { next: { revalidate: 60 } },
      )
      if (!res.ok) throw new Error("CoinGecko market_chart error")
      const data = await res.json()
      const prices: number[][] = data.prices || []
      const volumes: number[][] = data.total_volumes || []

      // Group into ~1h candles
      const candles: OhlcPoint[] = []
      const bucketMs = 60 * 60 * 1000 // 1 hour
      let bucketStart = prices.length > 0 ? Math.floor(prices[0][0] / bucketMs) * bucketMs : 0
      let bucketPrices: number[] = []
      let bucketVol = 0

      for (let i = 0; i < prices.length; i++) {
        const ts = prices[i][0]
        const price = prices[i][1]
        const vol = volumes[i]?.[1] || 0

        if (ts >= bucketStart + bucketMs && bucketPrices.length > 0) {
          const d = new Date(bucketStart)
          candles.push({
            time: `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2, "0")}:00`,
            open: bucketPrices[0],
            high: Math.max(...bucketPrices),
            low: Math.min(...bucketPrices),
            close: bucketPrices[bucketPrices.length - 1],
            volume: bucketVol,
          })
          bucketStart = Math.floor(ts / bucketMs) * bucketMs
          bucketPrices = []
          bucketVol = 0
        }
        bucketPrices.push(price)
        bucketVol += vol
      }
      // Flush last bucket
      if (bucketPrices.length > 0) {
        const d = new Date(bucketStart)
        candles.push({
          time: `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2, "0")}:00`,
          open: bucketPrices[0],
          high: Math.max(...bucketPrices),
          low: Math.min(...bucketPrices),
          close: bucketPrices[bucketPrices.length - 1],
          volume: bucketVol,
        })
      }
      return candles
    }

    // For 1W+, use OHLC endpoint + separate volume data
    const [ohlcRes, volRes] = await Promise.all([
      fetch(
        `https://api.coingecko.com/api/v3/coins/${coinId}/ohlc?vs_currency=usd&days=${days}`,
        { next: { revalidate: 120 } },
      ),
      fetch(
        `https://api.coingecko.com/api/v3/coins/${coinId}/market_chart?vs_currency=usd&days=${days}`,
        { next: { revalidate: 120 } },
      ),
    ])

    if (!ohlcRes.ok) throw new Error("CoinGecko OHLC API error")
    const ohlcRaw: number[][] = await ohlcRes.json()

    // Build volume map by date
    const volumeMap = new Map<string, number>()
    if (volRes.ok) {
      const volData = await volRes.json()
      const totalVolumes: number[][] = volData.total_volumes || []
      for (const [ts, vol] of totalVolumes) {
        const dateKey = new Date(ts).toISOString().split("T")[0]
        volumeMap.set(dateKey, (volumeMap.get(dateKey) || 0) + vol)
      }
    }

    // Aggregate intra-day OHLC entries into daily candles
    const dailyMap = new Map<
      string,
      { open: number; high: number; low: number; close: number; firstTs: number }
    >()
    for (const [ts, open, high, low, close] of ohlcRaw) {
      const dateKey = new Date(ts).toISOString().split("T")[0]
      const existing = dailyMap.get(dateKey)
      if (!existing) {
        dailyMap.set(dateKey, { open, high, low, close, firstTs: ts })
      } else {
        existing.high = Math.max(existing.high, high)
        existing.low = Math.min(existing.low, low)
        existing.close = close // last close of the day
      }
    }

    const result: OhlcPoint[] = []
    for (const [dateKey, candle] of dailyMap.entries()) {
      result.push({
        time: dateKey,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
        volume: volumeMap.get(dateKey) || 0,
      })
    }
    result.sort((a, b) => a.time.localeCompare(b.time))
    return result
  } catch (e) {
    console.error("[v0] Failed to fetch crypto OHLC:", e)
    return []
  }
}

// ─── Yahoo Finance OHLC (stocks & indices) ──────────────────
const YAHOO_BASE = "https://query1.finance.yahoo.com/v8/finance/chart"
const YAHOO_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
}

const yahooRangeMap: Record<string, { range: string; interval: string }> = {
  "1D": { range: "1d", interval: "5m" },
  "1W": { range: "5d", interval: "30m" },
  "1M": { range: "1mo", interval: "1d" },
  "3M": { range: "3mo", interval: "1d" },
  "6M": { range: "6mo", interval: "1d" },
  "1Y": { range: "1y", interval: "1wk" },
  "2Y": { range: "2y", interval: "1wk" },
  "5Y": { range: "5y", interval: "1mo" },
  ALL: { range: "max", interval: "1mo" },
}

async function fetchYahooOhlc(
  symbol: string,
  timeFrame: string,
): Promise<OhlcPoint[]> {
  try {
    const { range, interval } = yahooRangeMap[timeFrame] || {
      range: "3mo",
      interval: "1d",
    }

    const res = await fetch(
      `${YAHOO_BASE}/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}`,
      { headers: YAHOO_HEADERS, next: { revalidate: 60 } },
    )
    if (!res.ok) throw new Error(`Yahoo chart API error: ${res.status}`)

    const data = await res.json()
    const result = data?.chart?.result?.[0]
    if (!result) throw new Error("No chart result")

    const timestamps: number[] = result.timestamp || []
    const quote = result.indicators?.quote?.[0]
    if (!quote) throw new Error("No quote data")

    const opens: (number | null)[] = quote.open || []
    const highs: (number | null)[] = quote.high || []
    const lows: (number | null)[] = quote.low || []
    const closes: (number | null)[] = quote.close || []
    const volumes: (number | null)[] = quote.volume || []

    const candles: OhlcPoint[] = []
    for (let i = 0; i < timestamps.length; i++) {
      const o = opens[i]
      const h = highs[i]
      const l = lows[i]
      const c = closes[i]
      const v = volumes[i]
      if (o == null || h == null || l == null || c == null) continue

      const date = new Date(timestamps[i] * 1000)
      let timeStr: string
      if (interval === "1d" || interval === "1wk") {
        timeStr = date.toISOString().split("T")[0]
      } else {
        // Intraday: show date + time
        const m = date.getMonth() + 1
        const d = date.getDate()
        const hh = date.getHours().toString().padStart(2, "0")
        const mm = date.getMinutes().toString().padStart(2, "0")
        timeStr = `${m}/${d} ${hh}:${mm}`
      }

      candles.push({
        time: timeStr,
        open: Number(o.toFixed(4)),
        high: Number(h.toFixed(4)),
        low: Number(l.toFixed(4)),
        close: Number(c.toFixed(4)),
        volume: v || 0,
      })
    }

    return candles
  } catch (e) {
    console.error(`[v0] Yahoo chart failed for ${symbol}:`, e)
    return []
  }
}

// ─── Forex via Yahoo Finance (e.g. USDTWD=X) ────────────────
function forexToYahooSymbol(symbol: string): string {
  // "USD/TWD" -> "USDTWD=X"
  return symbol.replace("/", "") + "=X"
}

async function fetchForexOhlc(
  symbol: string,
  timeFrame: string,
): Promise<OhlcPoint[]> {
  const yahooSymbol = forexToYahooSymbol(symbol)
  return fetchYahooOhlc(yahooSymbol, timeFrame)
}

// ─── Main Handler ────────────────────────────────────────────
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const symbol = searchParams.get("symbol") || "BTC"
  const timeFrame = searchParams.get("timeframe") || "3M"
  const market = searchParams.get("market") || "crypto"

  let candles: OhlcPoint[] = []

  if (market === "crypto") {
    const coinId = cryptoIdMap[symbol] || symbol.toLowerCase()
    candles = await fetchCryptoOhlc(coinId, timeFrame)
  } else if (market === "forex") {
    candles = await fetchForexOhlc(symbol, timeFrame)
  } else {
    // tw or us stocks - use Yahoo Finance
    candles = await fetchYahooOhlc(symbol, timeFrame)
  }

  return NextResponse.json({ candles, symbol, timeFrame, market })
}
