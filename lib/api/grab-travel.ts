import apiConfig from "@/lib/apiConfig"
import type { AgodaPublisherReport, Paged } from "@/lib/api/agoda"

/** One row of the Overview sheet's "Clicks and installs by Grab campaign" table. */
export type GrabTravelCampaignRow = {
  campaign: string
  media_source: string | null
  impressions: number
  clicks: number
  installs: number
  net_valid_installs: number | null
}

type Totals = Omit<GrabTravelCampaignRow, "campaign" | "media_source">

/** What a file holds (preview; nothing saved). */
export type GrabTravelPreview = {
  file_name: string
  sheet: string
  header_row: number
  campaigns: GrabTravelCampaignRow[]
  totals: Totals
  /** Whether the Total line equals the sum of the rows; null when there is no Total line. */
  totals_match: boolean | null
  warnings: string[]
}

export type GrabTravelImportRecord = Totals & {
  id: string
  file_name: string
  campaigns: GrabTravelCampaignRow[]
  imported_by: { id: string; name: string | null; email: string } | null
  created_at: string
}

/** The Agoda-style report, plus which upload it was built from. */
export type GrabTravelPublisherReport = AgodaPublisherReport & {
  source: { file_name: string; imported_at: string }
}

export const grabTravelQueryKeys = {
  all: ["grab-travel"] as const,
  imports: ["grab-travel", "imports"] as const,
  publisherReport: ["grab-travel", "publisher-report"] as const,
}

/** Null until an admin has uploaded the Excel. */
export async function fetchGrabTravelPublisherReport(): Promise<GrabTravelPublisherReport | null> {
  const response = await apiConfig.get("/api/grab-travel/publisher-report")
  return (response.data.data ?? null) as GrabTravelPublisherReport | null
}

export async function fetchGrabTravelImports(
  page = 1,
  limit = 20
): Promise<Paged<GrabTravelImportRecord>> {
  const response = await apiConfig.get("/api/grab-travel/imports", {
    params: { page, limit },
  })
  return response.data.data as Paged<GrabTravelImportRecord>
}

function excelForm(file: File) {
  const form = new FormData()
  form.append("file", file)
  return form
}

/** Reads the workbook on the server and shows its figures; saves nothing. */
export async function previewGrabTravelImport(
  file: File
): Promise<GrabTravelPreview> {
  const response = await apiConfig.post(
    "/api/grab-travel/imports/preview",
    excelForm(file)
  )
  return response.data.data as GrabTravelPreview
}

export async function importGrabTravelFile(
  file: File
): Promise<GrabTravelImportRecord & { warnings: string[] }> {
  const response = await apiConfig.post(
    "/api/grab-travel/imports",
    excelForm(file)
  )
  return response.data.data as GrabTravelImportRecord & { warnings: string[] }
}
