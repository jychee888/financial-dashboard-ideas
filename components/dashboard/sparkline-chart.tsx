"use client"

interface SparklineChartProps {
  data: number[]
  width?: number
  height?: number
  color?: string
}

export function SparklineChart({
  data,
  width = 100,
  height = 32,
  color,
}: SparklineChartProps) {
  if (!data || data.length < 2) return null

  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1

  const isGain = data[data.length - 1] >= data[0]
  const strokeColor = color || (isGain ? "hsl(var(--gain))" : "hsl(var(--loss))")

  // Sample data points to reduce SVG complexity
  const step = Math.max(1, Math.floor(data.length / 40))
  const sampled = data.filter((_, i) => i % step === 0 || i === data.length - 1)

  const points = sampled
    .map((val, i) => {
      const x = (i / (sampled.length - 1)) * width
      const y = height - ((val - min) / range) * (height - 4) - 2
      return `${x},${y}`
    })
    .join(" ")

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible"
    >
      <polyline
        points={points}
        fill="none"
        stroke={strokeColor}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
