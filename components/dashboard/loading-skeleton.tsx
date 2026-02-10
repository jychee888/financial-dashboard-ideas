"use client"

export function DashboardSkeleton() {
  return (
    <div className="flex flex-col h-screen bg-background animate-pulse">
      {/* Header skeleton */}
      <div className="h-12 border-b border-border flex items-center px-4 gap-4">
        <div className="h-5 w-24 rounded bg-secondary" />
        <div className="h-5 w-40 rounded bg-secondary hidden md:block ml-auto" />
      </div>

      {/* Ticker bar skeleton */}
      <div className="h-14 border-b border-border flex items-center gap-0 overflow-hidden">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={`ticker-${i}`}
            className="flex items-center gap-3 border-r border-border px-4 py-2"
          >
            <div className="flex flex-col gap-1">
              <div className="h-3 w-12 rounded bg-secondary" />
              <div className="h-3 w-16 rounded bg-secondary" />
            </div>
            <div className="flex flex-col gap-1 items-end">
              <div className="h-4 w-20 rounded bg-secondary" />
              <div className="h-3 w-12 rounded bg-secondary" />
            </div>
          </div>
        ))}
      </div>

      {/* Tabs skeleton */}
      <div className="h-10 border-b border-border flex items-center px-4 gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={`tab-${i}`} className="h-5 w-16 rounded bg-secondary" />
        ))}
      </div>

      {/* Content skeleton */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-0">
        <div className="lg:col-span-3 p-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={`card-${i}`}
                className="h-48 rounded-lg bg-card border border-border"
              />
            ))}
          </div>
          <div className="h-96 rounded-lg bg-card border border-border" />
        </div>
        <div className="border-l border-border bg-card">
          <div className="p-4 flex flex-col gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={`list-${i}`} className="h-14 rounded bg-secondary" />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
