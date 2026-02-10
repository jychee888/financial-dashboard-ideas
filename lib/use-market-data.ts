import useSWR from "swr"
import type { MarketData, NewsItem } from "./types"

const fetcher = (url: string) => fetch(url).then((res) => res.json())

export function useMarketData() {
  const { data, error, isLoading, mutate } = useSWR<MarketData>(
    "/api/market",
    fetcher,
    {
      refreshInterval: 30000,
      revalidateOnFocus: true,
    }
  )

  return {
    data,
    error,
    isLoading,
    refresh: mutate,
  }
}

export function useNewsData() {
  const { data, error, isLoading } = useSWR<{ news: NewsItem[] }>(
    "/api/news",
    fetcher,
    {
      refreshInterval: 60000,
    }
  )

  return {
    news: data?.news || [],
    error,
    isLoading,
  }
}
