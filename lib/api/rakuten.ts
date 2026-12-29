import { subDays } from "date-fns"
import type { AxiosError } from "axios"

import type { RangePresetOption } from "@/components/reports/report-range-filter"
import apiConfig from "@/lib/apiConfig"
import { toApiDate, type ReportDateRange } from "@/lib/report-date-range"

/** The backend's list: `tmoe-backend/src/rakuten/rakuten-networks.ts`. The page opens on the first. */
export const RAKUTEN_NETWORKS = [
  { id: 1, label: "United States (USD)" },
  { id: 41, label: "Australia (AUD)" },
]

type RakutenFigures = {
  impressions: number
  clicks: number
  orders: number
  /** Money is a decimal string in the network's currency. */
  gross_sales: string
  sales: string
  gross_commission: string
  commission: string
}

export type RakutenReport = {
  network: { id: number; name: string; currency: string }
  start_date: string
  end_date: string
  fetched_at: string
  is_final: boolean
  warning: string | null
  totals: RakutenFigures
  advertisers: (RakutenFigures & { advertiser_name: string; mid: string })[]
}

/** Rakuten's current day. Its days run on GMT, so this can differ from the local date. */
export function rakutenToday(now = new Date()) {
  return new Date(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
}

/** Whole days, ending yesterday. */
const pastDays = (days: number) => (today: Date) => ({
  start_date: toApiDate(subDays(today, days)),
  end_date: toApiDate(subDays(today, 1)),
})

/**
 * All but Today are saved by the backend's daily job (`dailyRanges` in
 * `tmoe-backend/src/rakuten/rakuten-report.service.ts`), so they open without waiting for Rakuten.
 */
export const RAKUTEN_RANGE_PRESETS: RangePresetOption[] = [
  {
    value: "today",
    label: "Today so far",
    range: (today) => ({
      start_date: toApiDate(today),
      end_date: toApiDate(today),
    }),
  },
  { value: "yesterday", label: "Yesterday", range: pastDays(1) },
  { value: "past_7_days", label: "Past 7 days", range: pastDays(7) },
  { value: "past_30_days", label: "Past 30 days", range: pastDays(30) },
  { value: "past_year", label: "Past 1 year", range: pastDays(365) },
]

export const initialRakutenRange = () => pastDays(30)(rakutenToday())

export const rakutenReportKey = (network: number, range: ReportDateRange) =>
  ["rakuten", "report", network, range.start_date, range.end_date] as const

export async function fetchRakutenReport(
  network: number,
  range: ReportDateRange,
  refresh = false
): Promise<RakutenReport> {
  const { data } = await apiConfig.get("/api/rakuten/report", {
    params: { network, ...range, ...(refresh ? { refresh } : {}) },
  })
  return data.data
}

export function rakutenErrorMessage(error: unknown, fallback: string) {
  const message = (error as AxiosError<{ message?: string | string[] }>)
    ?.response?.data?.message
  return (Array.isArray(message) ? message[0] : message) ?? fallback
}
