import type { AxiosError } from "axios"

import apiConfig from "@/lib/apiConfig"
import type { ReportDateRange } from "@/lib/report-date-range"

/** A publisher's AON setup. The API never returns the key or the signing secret. */
export type AonAccount = {
  id: string
  publisher: { id: string; name: string }
  api_key_last4: string
  placement_ids: string[]
  webhook_path: string
  webhook_configured: boolean
  last_webhook_at: string | null
  sync_enabled: boolean
  last_synced_at: string | null
}

export type AonSyncRun = {
  id: string
  status: "RUNNING" | "SUCCESS" | "PARTIAL" | "FAILED"
  trigger: "MANUAL" | "SCHEDULED"
  started_at: string
  finished_at: string | null
  offer_count: number
  days_total: number
  days_done: number
  error: string | null
}

type AonFigures = {
  clicks: number
  conversions: number
  /** Decimal string in US dollars. */
  earnings_usd: string
}

export type AonOfferRow = AonFigures & {
  id: string
  placement_id: string
  offer_id: string
  source: "SEARCH" | "MANUAL" | "WEBHOOK"
  title: string | null
  entity_name: string | null
  offer_status: string | null
  last_error: string | null
}

export type AonEarningStatus =
  | "CONFIRMED"
  | "AVAILABLE"
  | "PAID_OUT"
  | "REJECTED"

/** One call from AON, saved as received and then processed. */
export type AonWebhookDelivery = {
  id: string
  delivery_id: string | null
  url: string
  event_count: number
  is_test: boolean
  status: "RECEIVED" | "PROCESSED" | "FAILED"
  attempts: number
  error: string | null
  received_at: string
}

export type AonReport = {
  range: ReportDateRange
  totals: AonFigures
  offers: AonOfferRow[]
  daily: (AonFigures & { date: string })[]
  earnings_by_status: {
    status: AonEarningStatus
    count: number
    amount_usd: string
  }[]
  earnings: {
    id: string
    status: AonEarningStatus
    offer_id: string
    amount_usd: string
    reason: string | null
    sub_ids: string[]
    occurred_at: string
  }[]
  webhook_deliveries: AonWebhookDelivery[]
  webhook_events: {
    id: string
    event_type: string
    is_test: boolean
    error: string | null
    received_at: string
    offer_id: string | null
    amount: string | null
  }[]
}

export type AonSearchOffer = {
  offer_id: string
  title: string
  description: string | null
  entity_name: string | null
  price: { amount: string; currency: string } | null
  commissions: { event: string; label: string }[]
  url: string | null
}

export type AonOfferItem =
  | { placement_id: string; offer_id: string }
  | { offer_link: string }

export type AonAccountInput = {
  api_key?: string
  placement_ids?: string[]
  webhook_secret?: string
  sync_enabled?: boolean
}

export const aonQueryKeys = {
  accounts: ["aon", "accounts"] as const,
  runs: (id: string) => ["aon", "runs", id] as const,
  reports: (id: string) => ["aon", "report", id] as const,
  report: (id: string, range: ReportDateRange) =>
    ["aon", "report", id, range.start_date, range.end_date] as const,
}

export function aonErrorMessage(error: unknown, fallback: string) {
  const message = (error as AxiosError<{ message?: string | string[] }>)
    ?.response?.data?.message
  return (Array.isArray(message) ? message[0] : message) ?? fallback
}

export async function fetchAonAccounts(): Promise<AonAccount[]> {
  const { data } = await apiConfig.get("/api/aon/accounts")
  return data.data
}

export async function createAonAccount(
  body: AonAccountInput & { publisher_profile_id: string; api_key: string }
): Promise<AonAccount> {
  const { data } = await apiConfig.post("/api/aon/accounts", body)
  return data.data
}

export async function updateAonAccount(
  id: string,
  body: AonAccountInput
): Promise<AonAccount> {
  const { data } = await apiConfig.patch(`/api/aon/accounts/${id}`, body)
  return data.data
}

export async function deleteAonAccount(id: string): Promise<void> {
  await apiConfig.delete(`/api/aon/accounts/${id}`)
}

/** Returns at once with a RUNNING run; poll `fetchAonRuns` for the outcome. */
export async function startAonSync(id: string): Promise<AonSyncRun> {
  const { data } = await apiConfig.post(`/api/aon/accounts/${id}/sync`)
  return data.data
}

export async function fetchAonRuns(id: string): Promise<AonSyncRun[]> {
  const { data } = await apiConfig.get(`/api/aon/accounts/${id}/runs`)
  return data.data
}

export async function fetchAonReport(
  id: string,
  range: ReportDateRange
): Promise<AonReport> {
  const { data } = await apiConfig.get(`/api/aon/accounts/${id}/report`, {
    params: range,
  })
  return data.data
}

export async function retryAonDelivery(
  id: string,
  deliveryId: string
): Promise<Pick<AonWebhookDelivery, "id" | "status" | "error">> {
  const { data } = await apiConfig.post(
    `/api/aon/accounts/${id}/webhook-deliveries/${deliveryId}/retry`
  )
  return data.data
}

export async function searchAonOffers(
  id: string,
  body: { placement_id: string; text: string; cursor?: string }
): Promise<{ offers: AonSearchOffer[]; next_cursor: string | null }> {
  const { data } = await apiConfig.post(
    `/api/aon/accounts/${id}/offer-search`,
    body
  )
  return data.data
}

export async function addAonOffers(
  id: string,
  body: { items: AonOfferItem[]; from_search?: boolean }
): Promise<{
  tracked: number
  rejected: { item: string; code: string; message: string }[]
}> {
  const { data } = await apiConfig.post(`/api/aon/accounts/${id}/offers`, body)
  return data.data
}

export async function removeAonOffer(
  id: string,
  offerId: string
): Promise<void> {
  await apiConfig.delete(`/api/aon/accounts/${id}/offers/${offerId}`)
}
