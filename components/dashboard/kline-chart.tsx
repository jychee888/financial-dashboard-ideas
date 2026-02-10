"use client"

import React from "react"
import { useEffect, useRef, useState, useCallback } from "react"
import useSWR from "swr"
import type { MarketAsset } from "@/lib/types"

interface KlineChartProps {
  asset: MarketAsset | null
}

interface CandleData {
  time: string
  open: number
  high: number
  low: number
  close: number
  volume: number
}

type TimeFrame = "1D" | "1W" | "1M" | "3M" | "6M" | "1Y" | "2Y" | "5Y" | "ALL"

interface IndicatorToggle {
  ma: boolean
  macd: boolean
}

const MA_CONFIGS = [
  { period: 5, color: "#f59e0b", label: "MA5" },
  { period: 10, color: "#a855f7", label: "MA10" },
  { period: 20, color: "#3b82f6", label: "MA20" },
  { period: 60, color: "#ec4899", label: "MA60" },
]

const fetcher = (url: string) => fetch(url).then((r) => r.json())

function fmtVol(v: number): string {
  if (v >= 1e9) return `${(v / 1e9).toFixed(1)}B`
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`
  if (v >= 1e3) return `${(v / 1e3).toFixed(1)}K`
  return v.toFixed(0)
}

function fmtPrice(p: number): string {
  if (p >= 10000) return p.toFixed(0)
  if (p >= 100) return p.toFixed(1)
  if (p >= 1) return p.toFixed(2)
  if (p >= 0.01) return p.toFixed(4)
  return p.toFixed(6)
}

function calcSMA(data: number[], period: number): (number | null)[] {
  const r: (number | null)[] = []
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      r.push(null)
    } else {
      let s = 0
      for (let j = i - period + 1; j <= i; j++) s += data[j]
      r.push(s / period)
    }
  }
  return r
}

function calcEMA(data: number[], period: number): number[] {
  const r: number[] = []
  const k = 2 / (period + 1)
  r[0] = data[0]
  for (let i = 1; i < data.length; i++) r[i] = data[i] * k + r[i - 1] * (1 - k)
  return r
}

function calcMACD(closes: number[]) {
  if (closes.length < 26)
    return {
      macd: closes.map(() => null),
      signal: closes.map(() => null),
      histogram: closes.map(() => null),
    }
  const e12 = calcEMA(closes, 12)
  const e26 = calcEMA(closes, 26)
  const macdLine: (number | null)[] = []
  for (let i = 0; i < closes.length; i++)
    macdLine.push(i < 25 ? null : e12[i] - e26[i])
  const valid = macdLine.filter((v) => v !== null) as number[]
  const sigEma = calcEMA(valid, 9)
  const signal: (number | null)[] = []
  const histogram: (number | null)[] = []
  let vi = 0
  for (let i = 0; i < closes.length; i++) {
    if (macdLine[i] === null) {
      signal.push(null)
      histogram.push(null)
    } else {
      if (vi < 8) {
        signal.push(null)
        histogram.push(null)
      } else {
        signal.push(sigEma[vi])
        histogram.push((macdLine[i] as number) - sigEma[vi])
      }
      vi++
    }
  }
  return { macd: macdLine, signal, histogram }
}

export function KlineChart({ asset }: KlineChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [timeFrame, setTimeFrame] = useState<TimeFrame>("3M")
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null)
  const [hoveredCandle, setHoveredCandle] = useState<CandleData | null>(null)
  const [indicators, setIndicators] = useState<IndicatorToggle>({
    ma: true,
    macd: false,
  })

  // --- Viewport state for zoom & pan (TradingView-style) ---
  const [viewStart, setViewStart] = useState(0) // index of first visible candle
  const [viewCount, setViewCount] = useState(80) // how many candles visible
  const isDragging = useRef(false)
  const dragStartX = useRef(0)
  const dragStartViewStart = useRef(0)
  const lastPinchDist = useRef<number | null>(null)

  const chartUrl = asset
    ? `/api/chart?symbol=${encodeURIComponent(asset.symbol)}&timeframe=${timeFrame}&market=${asset.market}`
    : null

  const { data: chartData, isLoading } = useSWR<{
    candles: CandleData[]
    symbol: string
  }>(chartUrl, fetcher, { revalidateOnFocus: false, dedupingInterval: 10000 })

  const allCandles = chartData?.candles || []

  // Reset viewport when data or timeframe changes
  useEffect(() => {
    if (allCandles.length > 0) {
      // Show more candles by default for longer time frames
      const defaultCounts: Record<string, number> = {
        "1D": 60,
        "1W": 80,
        "1M": 80,
        "3M": 90,
        "6M": 120,
        "1Y": 52,
        "2Y": 80,
        "5Y": 60,
        ALL: 80,
      }
      const desired = defaultCounts[timeFrame] || 80
      const count = Math.min(desired, allCandles.length)
      setViewCount(count)
      setViewStart(Math.max(0, allCandles.length - count))
    }
  }, [allCandles.length, timeFrame])

  // Clamp helpers
  const clampView = useCallback(
    (start: number, count: number) => {
      const total = allCandles.length
      if (total === 0) return { start: 0, count: 80 }
      const c = Math.max(10, Math.min(count, total))
      const s = Math.max(0, Math.min(start, total - c))
      return { start: s, count: c }
    },
    [allCandles.length]
  )

  // --- Mouse Wheel Zoom ---
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      const total = allCandles.length
      if (total === 0) return

      const rect = container.getBoundingClientRect()
      const padding = { left: 10, right: 72 }
      const chartWidth = rect.width - padding.left - padding.right
      const mouseXRatio = Math.max(
        0,
        Math.min(1, (e.clientX - rect.left - padding.left) / chartWidth)
      )

      const zoomFactor = e.deltaY > 0 ? 1.12 : 0.88
      const newCount = Math.round(viewCount * zoomFactor)
      const clamped = clampView(viewStart, newCount)

      // Zoom towards mouse position
      const anchorIdx = viewStart + mouseXRatio * viewCount
      const newStart = Math.round(anchorIdx - mouseXRatio * clamped.count)
      const final = clampView(newStart, clamped.count)

      setViewStart(final.start)
      setViewCount(final.count)
    }

    container.addEventListener("wheel", handleWheel, { passive: false })
    return () => container.removeEventListener("wheel", handleWheel)
  }, [allCandles.length, viewStart, viewCount, clampView])

  // --- Touch Pinch Zoom ---
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault()
        const dx = e.touches[0].clientX - e.touches[1].clientX
        const dy = e.touches[0].clientY - e.touches[1].clientY
        const dist = Math.sqrt(dx * dx + dy * dy)
        if (lastPinchDist.current !== null) {
          const scale = lastPinchDist.current / dist
          const newCount = Math.round(viewCount * scale)
          const clamped = clampView(viewStart, newCount)
          const mid = viewStart + viewCount / 2
          const newStart = Math.round(mid - clamped.count / 2)
          const final = clampView(newStart, clamped.count)
          setViewStart(final.start)
          setViewCount(final.count)
        }
        lastPinchDist.current = dist
      } else if (e.touches.length === 1 && isDragging.current) {
        const dx = e.touches[0].clientX - dragStartX.current
        const rect = container.getBoundingClientRect()
        const padding = { left: 10, right: 72 }
        const chartWidth = rect.width - padding.left - padding.right
        const candleGap = chartWidth / viewCount
        const indexShift = Math.round(-dx / candleGap)
        const newStart = dragStartViewStart.current + indexShift
        const clamped = clampView(newStart, viewCount)
        setViewStart(clamped.start)
      }
    }

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        isDragging.current = true
        dragStartX.current = e.touches[0].clientX
        dragStartViewStart.current = viewStart
      }
      if (e.touches.length === 2) lastPinchDist.current = null
    }

    const handleTouchEnd = () => {
      isDragging.current = false
      lastPinchDist.current = null
    }

    container.addEventListener("touchstart", handleTouchStart, { passive: true })
    container.addEventListener("touchmove", handleTouchMove, { passive: false })
    container.addEventListener("touchend", handleTouchEnd, { passive: true })
    return () => {
      container.removeEventListener("touchstart", handleTouchStart)
      container.removeEventListener("touchmove", handleTouchMove)
      container.removeEventListener("touchend", handleTouchEnd)
    }
  }, [allCandles.length, viewStart, viewCount, clampView])

  // --- Mouse Drag Pan ---
  const handleMouseDown = (e: React.MouseEvent) => {
    isDragging.current = true
    dragStartX.current = e.clientX
    dragStartViewStart.current = viewStart
  }

  const handleMouseMoveChart = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const r = canvas.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    setMousePos({ x, y })

    if (isDragging.current) {
      const dx = e.clientX - dragStartX.current
      const padding = { left: 10, right: 72 }
      const chartWidth = r.width - padding.left - padding.right
      const candleGap = chartWidth / viewCount
      const indexShift = Math.round(-dx / candleGap)
      const newStart = dragStartViewStart.current + indexShift
      const clamped = clampView(newStart, viewCount)
      setViewStart(clamped.start)
    }
  }

  const handleMouseUp = () => {
    isDragging.current = false
  }

  useEffect(() => {
    const handleGlobalMouseUp = () => {
      isDragging.current = false
    }
    window.addEventListener("mouseup", handleGlobalMouseUp)
    return () => window.removeEventListener("mouseup", handleGlobalMouseUp)
  }, [])

  // --- Draw Chart ---
  const drawChart = useCallback(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container || allCandles.length === 0) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const rect = container.getBoundingClientRect()
    const dpr = window.devicePixelRatio || 1
    const W = rect.width
    const H = rect.height
    canvas.width = W * dpr
    canvas.height = H * dpr
    canvas.style.width = `${W}px`
    canvas.style.height = `${H}px`
    ctx.scale(dpr, dpr)

    // Visible slice
    const vEnd = Math.min(viewStart + viewCount, allCandles.length)
    const vStart = Math.max(0, vEnd - viewCount)
    const candles = allCandles.slice(vStart, vEnd)
    if (candles.length === 0) return

    // Colors
    const BG = "#141a22"
    const GRID = "#1c2430"
    const TEXT = "#5a6a80"
    const GAIN = "#22c55e"
    const LOSS = "#ef4444"
    const GAIN_A = "rgba(34,197,94,0.18)"
    const LOSS_A = "rgba(239,68,68,0.18)"
    const CROSS = "rgba(100,130,170,0.35)"
    const LABEL_BG = "#2563eb"
    const LABEL_TX = "#ffffff"
    const MACD_L = "#3b82f6"
    const SIG_L = "#f59e0b"
    const H_GAIN = "rgba(34,197,94,0.55)"
    const H_LOSS = "rgba(239,68,68,0.55)"
    const SEP = "#1e2a38"

    ctx.fillStyle = BG
    ctx.fillRect(0, 0, W, H)

    const pad = { top: 16, right: 72, bottom: 24, left: 10 }
    const cW = W - pad.left - pad.right
    const tH = H - pad.top - pad.bottom

    // Ratios
    let pR = 0.78,
      vR = 0.22,
      mR = 0
    if (indicators.macd) {
      pR = 0.55
      vR = 0.18
      mR = 0.27
    }
    const pH = tH * pR
    const vH = tH * vR
    const mH = tH * mR
    const vTop = pad.top + pH
    const mTop = vTop + vH

    // Price range (from visible candles only)
    const highs = candles.map((c) => c.high)
    const lows = candles.map((c) => c.low)
    let pMin = Math.min(...lows)
    let pMax = Math.max(...highs)

    // Include visible MA values in price range
    const allCloses = allCandles.map((c) => c.close)
    const maVals = indicators.ma
      ? MA_CONFIGS.map((cfg) => ({
          ...cfg,
          values: calcSMA(allCloses, cfg.period),
        }))
      : []

    if (indicators.ma) {
      for (const ma of maVals) {
        for (let i = vStart; i < vEnd; i++) {
          const v = ma.values[i]
          if (v !== null) {
            if (v < pMin) pMin = v
            if (v > pMax) pMax = v
          }
        }
      }
    }

    const pRange = pMax - pMin || 1
    const pPad = pRange * 0.06
    const aMin = pMin - pPad
    const aMax = pMax + pPad
    const aRange = aMax - aMin

    // Volume range
    const maxVol = Math.max(...candles.map((c) => c.volume), 1)

    // Candle geometry
    const gap = cW / candles.length
    const bodyW = Math.max(1, Math.min(gap * 0.7, 20))
    const wickW = Math.max(1, bodyW < 4 ? 1 : 1.5)

    // Helpers
    const pToY = (p: number) => pad.top + ((aMax - p) / aRange) * pH

    // --- Grid (price) ---
    const gridN = 5
    ctx.font = "10px monospace"
    ctx.textAlign = "right"
    for (let i = 0; i <= gridN; i++) {
      const y = pad.top + (pH / gridN) * i
      ctx.strokeStyle = GRID
      ctx.lineWidth = 0.5
      ctx.beginPath()
      ctx.moveTo(pad.left, y)
      ctx.lineTo(W - pad.right, y)
      ctx.stroke()
      const price = aMax - (aRange / gridN) * i
      ctx.fillStyle = TEXT
      ctx.fillText(fmtPrice(price), W - 4, y + 3)
    }

    // Panel separators
    ctx.strokeStyle = SEP
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(pad.left, vTop)
    ctx.lineTo(W - pad.right, vTop)
    ctx.stroke()
    if (indicators.macd) {
      ctx.beginPath()
      ctx.moveTo(pad.left, mTop)
      ctx.lineTo(W - pad.right, mTop)
      ctx.stroke()
    }

    // Volume grid
    ctx.strokeStyle = GRID
    ctx.lineWidth = 0.3
    const volMid = vTop + vH / 2
    ctx.beginPath()
    ctx.moveTo(pad.left, volMid)
    ctx.lineTo(W - pad.right, volMid)
    ctx.stroke()
    ctx.fillStyle = TEXT
    ctx.font = "9px monospace"
    ctx.textAlign = "right"
    ctx.fillText(fmtVol(maxVol), W - 4, vTop + 11)
    ctx.fillText(fmtVol(maxVol / 2), W - 4, volMid + 3)
    ctx.textAlign = "left"
    ctx.fillText("Vol", pad.left + 4, vTop + 11)

    // --- Draw candles + volume ---
    let hovIdx = -1

    for (let i = 0; i < candles.length; i++) {
      const c = candles[i]
      const x = pad.left + i * gap + gap / 2
      const isG = c.close >= c.open
      const col = isG ? GAIN : LOSS

      // Volume bar
      const volBarH = (c.volume / maxVol) * (vH - 4)
      ctx.fillStyle = isG ? GAIN_A : LOSS_A
      ctx.fillRect(x - bodyW / 2, vTop + vH - volBarH, bodyW, volBarH)

      // Wick
      const hY = pToY(c.high)
      const lY = pToY(c.low)
      ctx.strokeStyle = col
      ctx.lineWidth = wickW
      ctx.beginPath()
      ctx.moveTo(x, hY)
      ctx.lineTo(x, lY)
      ctx.stroke()

      // Body
      const oY = pToY(c.open)
      const cY = pToY(c.close)
      const bTop = Math.min(oY, cY)
      const bH = Math.max(1, Math.abs(cY - oY))

      if (isG && bodyW > 3) {
        // Hollow body for gain (TradingView style)
        ctx.strokeStyle = col
        ctx.lineWidth = 1.2
        ctx.strokeRect(x - bodyW / 2, bTop, bodyW, bH)
      } else {
        ctx.fillStyle = col
        ctx.fillRect(x - bodyW / 2, bTop, bodyW, bH)
      }

      // Hit test
      if (mousePos) {
        if (mousePos.x >= x - gap / 2 && mousePos.x < x + gap / 2) hovIdx = i
      }
    }

    // --- MA Lines (draw on full allCandles, but only the visible portion) ---
    if (indicators.ma) {
      for (const ma of maVals) {
        ctx.strokeStyle = ma.color
        ctx.lineWidth = 1.2
        ctx.beginPath()
        let started = false
        for (let i = vStart; i < vEnd; i++) {
          const v = ma.values[i]
          if (v === null) continue
          const x = pad.left + (i - vStart) * gap + gap / 2
          const y = pToY(v)
          if (!started) {
            ctx.moveTo(x, y)
            started = true
          } else {
            ctx.lineTo(x, y)
          }
        }
        ctx.stroke()
      }
    }

    // --- MACD Panel ---
    if (indicators.macd) {
      const macdData = calcMACD(allCloses)
      const macdSlice = {
        macd: macdData.macd.slice(vStart, vEnd),
        signal: macdData.signal.slice(vStart, vEnd),
        histogram: macdData.histogram.slice(vStart, vEnd),
      }

      const allMV = [
        ...macdSlice.macd.filter((v) => v !== null),
        ...macdSlice.signal.filter((v) => v !== null),
        ...macdSlice.histogram.filter((v) => v !== null),
      ] as number[]

      if (allMV.length > 0) {
        const mMax = Math.max(...allMV.map(Math.abs)) * 1.15
        const mMidY = mTop + mH / 2
        const mAreaH = mH - 8

        // Zero line
        ctx.strokeStyle = GRID
        ctx.lineWidth = 0.5
        ctx.beginPath()
        ctx.moveTo(pad.left, mMidY)
        ctx.lineTo(W - pad.right, mMidY)
        ctx.stroke()

        // Quarter lines
        ctx.lineWidth = 0.3
        const qH = mAreaH / 4
        for (const off of [-qH, qH]) {
          ctx.beginPath()
          ctx.moveTo(pad.left, mMidY + off)
          ctx.lineTo(W - pad.right, mMidY + off)
          ctx.stroke()
        }

        // Labels
        ctx.fillStyle = TEXT
        ctx.font = "9px monospace"
        ctx.textAlign = "right"
        ctx.fillText(fmtPrice(mMax), W - 4, mTop + 11)
        ctx.fillText(`-${fmtPrice(mMax)}`, W - 4, mTop + mH - 4)
        ctx.fillText("0", W - 4, mMidY + 3)
        ctx.textAlign = "left"
        ctx.fillText("MACD(12,26,9)", pad.left + 4, mTop + 11)

        const mToY = (v: number) => mMidY - (v / mMax) * (mAreaH / 2)

        // Histogram
        for (let i = 0; i < macdSlice.histogram.length; i++) {
          const v = macdSlice.histogram[i]
          if (v === null) continue
          const x = pad.left + i * gap + gap / 2
          const barH = Math.abs((v / mMax) * (mAreaH / 2))
          const barY = v >= 0 ? mMidY - barH : mMidY
          ctx.fillStyle = v >= 0 ? H_GAIN : H_LOSS
          ctx.fillRect(x - bodyW / 2, barY, bodyW, barH)
        }

        // MACD line
        ctx.strokeStyle = MACD_L
        ctx.lineWidth = 1.2
        ctx.beginPath()
        let s1 = false
        for (let i = 0; i < macdSlice.macd.length; i++) {
          const v = macdSlice.macd[i]
          if (v === null) continue
          const x = pad.left + i * gap + gap / 2
          if (!s1) {
            ctx.moveTo(x, mToY(v))
            s1 = true
          } else ctx.lineTo(x, mToY(v))
        }
        ctx.stroke()

        // Signal line
        ctx.strokeStyle = SIG_L
        ctx.lineWidth = 1.2
        ctx.beginPath()
        s1 = false
        for (let i = 0; i < macdSlice.signal.length; i++) {
          const v = macdSlice.signal[i]
          if (v === null) continue
          const x = pad.left + i * gap + gap / 2
          if (!s1) {
            ctx.moveTo(x, mToY(v))
            s1 = true
          } else ctx.lineTo(x, mToY(v))
        }
        ctx.stroke()
      }
    }

    // --- Crosshair ---
    if (mousePos && !isDragging.current) {
      const mx = mousePos.x
      const my = mousePos.y
      const bEdge = indicators.macd ? mTop + mH : vTop + vH
      const inChart =
        mx >= pad.left && mx <= W - pad.right && my >= pad.top && my <= bEdge

      if (inChart) {
        ctx.strokeStyle = CROSS
        ctx.lineWidth = 0.5
        ctx.setLineDash([4, 3])

        // Vertical
        ctx.beginPath()
        ctx.moveTo(mx, pad.top)
        ctx.lineTo(mx, bEdge)
        ctx.stroke()

        // Horizontal (only in price area)
        if (my <= vTop) {
          ctx.beginPath()
          ctx.moveTo(pad.left, my)
          ctx.lineTo(W - pad.right, my)
          ctx.stroke()
          ctx.setLineDash([])

          // Price label on right axis
          const hp = aMax - ((my - pad.top) / pH) * aRange
          ctx.fillStyle = LABEL_BG
          ctx.fillRect(W - pad.right, my - 9, pad.right, 18)
          ctx.fillStyle = LABEL_TX
          ctx.font = "10px monospace"
          ctx.textAlign = "right"
          ctx.fillText(fmtPrice(hp), W - 4, my + 4)
        } else {
          ctx.setLineDash([])
        }

        // Highlight hovered vol bar
        if (hovIdx >= 0) {
          const hc = candles[hovIdx]
          const hx = pad.left + hovIdx * gap + gap / 2
          const volBarH = (hc.volume / maxVol) * (vH - 4)
          ctx.fillStyle = hc.close >= hc.open ? GAIN : LOSS
          ctx.globalAlpha = 0.45
          ctx.fillRect(hx - bodyW / 2, vTop + vH - volBarH, bodyW, volBarH)
          ctx.globalAlpha = 1
        }

        // Date label at bottom
        if (hovIdx >= 0) {
          const hc = candles[hovIdx]
          const hx = pad.left + hovIdx * gap + gap / 2
          ctx.fillStyle = LABEL_BG
          ctx.font = "9px monospace"
          const tw = ctx.measureText(hc.time).width + 10
          ctx.fillRect(hx - tw / 2, H - 20, tw, 16)
          ctx.fillStyle = LABEL_TX
          ctx.textAlign = "center"
          ctx.fillText(hc.time, hx, H - 8)
        }
      }
    }

    // --- Date labels ---
    ctx.fillStyle = TEXT
    ctx.font = "9px monospace"
    ctx.textAlign = "center"
    const step = Math.max(1, Math.floor(candles.length / 7))
    for (let i = 0; i < candles.length; i += step) {
      const x = pad.left + i * gap + gap / 2
      ctx.fillText(candles[i].time.slice(5), x, H - 6)
    }

    // --- Viewport scroll indicator ---
    const total = allCandles.length
    if (total > viewCount) {
      const barW = cW
      const barH = 3
      const barY = H - 2
      ctx.fillStyle = GRID
      ctx.fillRect(pad.left, barY, barW, barH)
      const thumbW = (viewCount / total) * barW
      const thumbX = pad.left + (vStart / total) * barW
      ctx.fillStyle = "rgba(100,130,170,0.5)"
      ctx.beginPath()
      ctx.roundRect(thumbX, barY, thumbW, barH, 1.5)
      ctx.fill()
    }

    return hovIdx >= 0 ? candles[hovIdx] : null
  }, [allCandles, viewStart, viewCount, mousePos, indicators])

  useEffect(() => {
    const h = drawChart()
    setHoveredCandle(h ?? null)
  }, [drawChart])

  useEffect(() => {
    const obs = new ResizeObserver(() => drawChart())
    if (containerRef.current) obs.observe(containerRef.current)
    return () => obs.disconnect()
  }, [drawChart])

  const timeFrames: TimeFrame[] = ["1D", "1W", "1M", "3M", "6M", "1Y", "2Y", "5Y", "ALL"]

  if (!asset) {
    return (
      <div className="flex flex-col h-full items-center justify-center text-muted-foreground">
        <svg
          className="mb-3 h-10 w-10 text-muted-foreground/40"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z"
          />
        </svg>
        <p className="text-sm">Select an asset to view its chart</p>
      </div>
    )
  }

  // OHLCV info bar data
  const vEnd = Math.min(viewStart + viewCount, allCandles.length)
  const vStartClamped = Math.max(0, vEnd - viewCount)
  const visibleCandles = allCandles.slice(vStartClamped, vEnd)
  const displayCandle = hoveredCandle || visibleCandles[visibleCandles.length - 1]
  const lastCandle = visibleCandles[visibleCandles.length - 1]
  const prevCandle = visibleCandles.length >= 2 ? visibleCandles[visibleCandles.length - 2] : null
  const priceChange = lastCandle && prevCandle ? lastCandle.close - prevCandle.close : 0
  const isGain = priceChange >= 0

  // MA values for info bar
  const allCloses = allCandles.map((c) => c.close)
  const displayGlobalIdx = hoveredCandle
    ? vStartClamped + visibleCandles.indexOf(hoveredCandle)
    : allCandles.length - 1
  const displayMAs = indicators.ma
    ? MA_CONFIGS.map((cfg) => {
        const vals = calcSMA(allCloses, cfg.period)
        return { ...cfg, value: displayGlobalIdx >= 0 ? vals[displayGlobalIdx] : null }
      })
    : []

  const displayMacdData = indicators.macd ? calcMACD(allCloses) : null
  const displayMacd =
    displayMacdData && displayGlobalIdx >= 0
      ? {
          macd: displayMacdData.macd[displayGlobalIdx],
          signal: displayMacdData.signal[displayGlobalIdx],
          histogram: displayMacdData.histogram[displayGlobalIdx],
        }
      : null

  // Zoom range label
  const zoomPercent = allCandles.length > 0 ? Math.round((viewCount / allCandles.length) * 100) : 100

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            {asset.image && (
              <img
                src={asset.image || "/placeholder.svg"}
                alt={asset.name}
                className="h-6 w-6 rounded-full"
                crossOrigin="anonymous"
              />
            )}
            <span className="text-sm font-bold text-foreground font-mono">
              {asset.symbol}
            </span>
            <span className="text-xs text-muted-foreground">{asset.name}</span>
          </div>
          {lastCandle && (
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold text-foreground font-mono">
                {fmtPrice(lastCandle.close)}
              </span>
              <span
                className={`text-xs font-mono font-medium ${isGain ? "text-gain" : "text-loss"}`}
              >
                {isGain ? "+" : ""}
                {fmtPrice(priceChange)}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          {/* Zoom info */}
          <span className="text-[10px] text-muted-foreground font-mono hidden md:block">
            {viewCount}/{allCandles.length} ({zoomPercent}%)
          </span>

          {/* Zoom buttons */}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => {
                const c = clampView(viewStart, viewCount + 15)
                const mid = viewStart + viewCount / 2
                const s = Math.round(mid - c.count / 2)
                const f = clampView(s, c.count)
                setViewStart(f.start)
                setViewCount(f.count)
              }}
              className="px-1.5 py-0.5 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary rounded font-mono"
              title="Zoom Out"
            >
              -
            </button>
            <button
              type="button"
              onClick={() => {
                const c = clampView(viewStart, viewCount - 15)
                const mid = viewStart + viewCount / 2
                const s = Math.round(mid - c.count / 2)
                const f = clampView(s, c.count)
                setViewStart(f.start)
                setViewCount(f.count)
              }}
              className="px-1.5 py-0.5 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary rounded font-mono"
              title="Zoom In"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => {
                setViewCount(Math.min(80, allCandles.length))
                setViewStart(Math.max(0, allCandles.length - Math.min(80, allCandles.length)))
              }}
              className="px-1.5 py-0.5 text-[10px] text-muted-foreground hover:text-foreground hover:bg-secondary rounded font-mono"
              title="Reset Zoom"
            >
              RST
            </button>
          </div>

          {/* Indicator Toggles */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIndicators((p) => ({ ...p, ma: !p.ma }))}
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-mono transition-colors ${
                indicators.ma
                  ? "bg-primary/15 text-primary border border-primary/30"
                  : "text-muted-foreground hover:text-foreground border border-border hover:border-muted-foreground/40"
              }`}
            >
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full ${indicators.ma ? "bg-primary" : "bg-muted-foreground/40"}`}
              />
              MA
            </button>
            <button
              type="button"
              onClick={() => setIndicators((p) => ({ ...p, macd: !p.macd }))}
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-mono transition-colors ${
                indicators.macd
                  ? "bg-primary/15 text-primary border border-primary/30"
                  : "text-muted-foreground hover:text-foreground border border-border hover:border-muted-foreground/40"
              }`}
            >
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full ${indicators.macd ? "bg-primary" : "bg-muted-foreground/40"}`}
              />
              MACD
            </button>
          </div>

          {/* Time Frame */}
          <div className="flex items-center gap-1">
            {timeFrames.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeFrame(tf)}
                className={`px-2.5 py-1 text-xs rounded font-mono transition-colors ${
                  timeFrame === tf
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* OHLCV + MA Info */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 px-4 py-1.5 text-xs text-muted-foreground border-b border-border">
        {displayCandle && (
          <>
            <span>
              O <span className="text-foreground font-mono">{fmtPrice(displayCandle.open)}</span>
            </span>
            <span>
              H <span className="text-foreground font-mono">{fmtPrice(displayCandle.high)}</span>
            </span>
            <span>
              L <span className="text-foreground font-mono">{fmtPrice(displayCandle.low)}</span>
            </span>
            <span>
              C <span className="text-foreground font-mono">{fmtPrice(displayCandle.close)}</span>
            </span>
            <span>
              Vol <span className="text-foreground font-mono">{fmtVol(displayCandle.volume)}</span>
            </span>
          </>
        )}
        {displayMAs.map((ma) => (
          <span key={ma.label}>
            <span style={{ color: ma.color }} className="font-mono">
              {ma.label}
            </span>{" "}
            <span className="text-foreground font-mono">
              {ma.value !== null ? fmtPrice(ma.value) : "--"}
            </span>
          </span>
        ))}
        {displayMacd && (
          <>
            <span>
              <span style={{ color: "#3b82f6" }} className="font-mono">
                MACD
              </span>{" "}
              <span className="text-foreground font-mono">
                {displayMacd.macd !== null ? displayMacd.macd.toFixed(4) : "--"}
              </span>
            </span>
            <span>
              <span style={{ color: "#f59e0b" }} className="font-mono">
                Signal
              </span>{" "}
              <span className="text-foreground font-mono">
                {displayMacd.signal !== null ? displayMacd.signal.toFixed(4) : "--"}
              </span>
            </span>
            <span>
              <span className="font-mono text-muted-foreground">Hist</span>{" "}
              <span
                className={`font-mono ${displayMacd.histogram !== null && displayMacd.histogram >= 0 ? "text-gain" : "text-loss"}`}
              >
                {displayMacd.histogram !== null ? displayMacd.histogram.toFixed(4) : "--"}
              </span>
            </span>
          </>
        )}
        {hoveredCandle && (
          <span className="text-muted-foreground/60 font-mono">{hoveredCandle.time}</span>
        )}
      </div>

      {/* Canvas */}
      <div ref={containerRef} className="flex-1 min-h-0 relative select-none">
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-card/80 z-10">
            <div className="flex items-center gap-2 text-muted-foreground">
              <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              <span className="text-xs">Loading chart data...</span>
            </div>
          </div>
        )}
        <canvas
          ref={canvasRef}
          className={`w-full h-full ${isDragging.current ? "cursor-grabbing" : "cursor-crosshair"}`}
          onMouseMove={handleMouseMoveChart}
          onMouseDown={handleMouseDown}
          onMouseUp={handleMouseUp}
          onMouseLeave={() => {
            setMousePos(null)
            isDragging.current = false
          }}
        />
      </div>
    </div>
  )
}
