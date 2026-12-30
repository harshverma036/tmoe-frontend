"use client"

import { useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import toast from "react-hot-toast"
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Upload,
} from "lucide-react"

import { AgodaPublisherReportView } from "@/components/agoda/agoda-publisher-report"
import { GRAB_TRAVEL_REPORT_CONFIG } from "@/components/grab-travel/grab-travel-report-config"
import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { LoadingSkeleton } from "@/components/ui/loading-skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { apiMessage, formatDate, formatInt } from "@/lib/agoda-format"
import {
  fetchGrabTravelImports,
  grabTravelQueryKeys,
  importGrabTravelFile,
  previewGrabTravelImport,
  type GrabTravelCampaignRow,
  type GrabTravelPreview,
} from "@/lib/api/grab-travel"
import { UserRole } from "@/lib/dashboard-nav"
import { useDashboardUserRole } from "@/lib/hooks/use-dashboard-user-role"
import { cn } from "@/lib/utils"

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 px-3 py-2.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold text-foreground tabular-nums">
        {formatInt(value)}
      </p>
    </div>
  )
}

/** The workbook's clicks and installs table, as read. */
function CampaignTable({
  campaigns,
  totals,
}: {
  campaigns: GrabTravelCampaignRow[]
  totals: Omit<GrabTravelCampaignRow, "campaign" | "media_source">
}) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Grab campaign</TableHead>
            <TableHead>Media source</TableHead>
            <TableHead className="text-right">Impressions</TableHead>
            <TableHead className="text-right">Clicks</TableHead>
            <TableHead className="text-right">Installs</TableHead>
            <TableHead className="text-right">Net valid installs</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {campaigns.map((row, i) => (
            <TableRow key={`${row.campaign}-${row.media_source}-${i}`}>
              <TableCell className="font-medium text-foreground">
                {row.campaign}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {row.media_source ?? "—"}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatInt(row.impressions)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatInt(row.clicks)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatInt(row.installs)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {row.net_valid_installs === null
                  ? "—"
                  : formatInt(row.net_valid_installs)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell className="font-medium" colSpan={2}>
              Total (used in the report)
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {formatInt(totals.impressions)}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {formatInt(totals.clicks)}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {formatInt(totals.installs)}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {totals.net_valid_installs === null
                ? "—"
                : formatInt(totals.net_valid_installs)}
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  )
}

function PreviewView({ preview }: { preview: GrabTravelPreview }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Figure label="Clicks" value={preview.totals.clicks} />
        <Figure
          label="Installs (unique users)"
          value={preview.totals.installs}
        />
        <Figure label="Impressions" value={preview.totals.impressions} />
      </div>
      <p className="text-sm text-muted-foreground">
        Read from the &quot;{preview.sheet}&quot; sheet, table starting on row{" "}
        {preview.header_row}.{" "}
        {preview.totals_match === null ? (
          "It has no Total line, so the rows are added up."
        ) : preview.totals_match ? (
          <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="size-4" /> The Total line matches the rows.
          </span>
        ) : null}
      </p>
      <CampaignTable campaigns={preview.campaigns} totals={preview.totals} />
      {preview.warnings.length > 0 ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-900/60 dark:bg-amber-950/30">
          <p className="mb-1 flex items-center gap-1.5 font-medium text-amber-800 dark:text-amber-300">
            <AlertTriangle className="size-4" /> To check
          </p>
          <ul className="list-disc space-y-0.5 pl-5 text-amber-900 dark:text-amber-200">
            {preview.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

export default function GrabTravelPage() {
  const { role, isReady } = useDashboardUserRole()
  const isAdmin = isReady && role === UserRole.ADMIN
  const queryClient = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)

  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<GrabTravelPreview | null>(null)
  const [dragging, setDragging] = useState(false)

  const importsQuery = useQuery({
    queryKey: grabTravelQueryKeys.imports,
    queryFn: () => fetchGrabTravelImports(1, 50),
    enabled: isAdmin,
    staleTime: 0,
  })

  const previewMutation = useMutation({
    mutationFn: previewGrabTravelImport,
    onSuccess: setPreview,
  })
  const importMutation = useMutation({
    mutationFn: importGrabTravelFile,
    onSuccess: (record) => {
      setPreview(null)
      setFile(null)
      if (inputRef.current) inputRef.current.value = ""
      toast.success(
        `Report updated: ${formatInt(record.clicks)} clicks, ${formatInt(record.installs)} installs`
      )
      queryClient.invalidateQueries(grabTravelQueryKeys.all)
    },
  })

  const choose = (next: File | null | undefined) => {
    if (!next) return
    setFile(next)
    setPreview(null)
    importMutation.reset()
    previewMutation.mutate(next)
  }

  const reset = () => {
    setFile(null)
    setPreview(null)
    previewMutation.reset()
    importMutation.reset()
    if (inputRef.current) inputRef.current.value = ""
  }

  if (!isReady) return <LoadingSkeleton className="h-48 w-full" />
  if (role !== UserRole.ADMIN) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Grab Travel</CardTitle>
          <CardDescription>This page is available to admins only.</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const latest = importsQuery.data?.items[0]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        breadcrumbs={
          <>
            TMOE Admin <span className="mx-1.5">/</span> Grab Travel
          </>
        }
        title="Grab Travel"
        description="Upload the Grab Tourist “Delivery and Quality” Excel. The clicks and installs table on its Overview sheet (row 59 in the December file) sets the figures for Grab Travel's Publisher Report; each upload replaces the last one's figures."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>1. Choose the Excel</CardTitle>
            <CardDescription>
              It is checked first; nothing is saved until you confirm.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <label
              htmlFor="grab-travel-file"
              onDragOver={(event) => {
                event.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault()
                setDragging(false)
                choose(event.dataTransfer.files?.[0])
              }}
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border px-6 py-10 text-center transition-colors hover:bg-muted/40",
                dragging && "border-primary bg-primary/5"
              )}
            >
              {previewMutation.isLoading ? (
                <Loader2 className="size-6 animate-spin text-muted-foreground" />
              ) : file ? (
                <FileSpreadsheet className="size-6 text-muted-foreground" />
              ) : (
                <Upload className="size-6 text-muted-foreground" />
              )}
              <p className="text-sm font-medium text-foreground">
                {file ? file.name : "Drop the Excel here, or click to choose it"}
              </p>
              <p className="text-xs text-muted-foreground">
                {file
                  ? `${(file.size / 1024 / 1024).toFixed(1)} MB${previewMutation.isLoading ? " · checking…" : ""}`
                  : "Grab Tourist - Delivery and Quality ….xlsx"}
              </p>
              <input
                ref={inputRef}
                id="grab-travel-file"
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="sr-only"
                onChange={(event) => choose(event.target.files?.[0])}
              />
            </label>

            {previewMutation.isError ? (
              <p
                className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
                role="alert"
              >
                {apiMessage(previewMutation.error, "The file could not be checked.")}
              </p>
            ) : null}
            {importMutation.isError ? (
              <p
                className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
                role="alert"
              >
                {apiMessage(importMutation.error, "The import failed; nothing was saved.")}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Figures in use</CardTitle>
            <CardDescription>
              {latest
                ? `From ${latest.file_name}, uploaded ${formatDate(latest.created_at.slice(0, 10))}.`
                : "Nothing uploaded yet."}
            </CardDescription>
          </CardHeader>
          {latest ? (
            <CardContent className="grid gap-3">
              <Figure label="Clicks" value={latest.clicks} />
              <Figure label="Installs (unique users)" value={latest.installs} />
            </CardContent>
          ) : null}
        </Card>
      </div>

      {preview ? (
        <Card>
          <CardHeader>
            <CardTitle>2. Check and import</CardTitle>
            <CardDescription>{preview.file_name}</CardDescription>
          </CardHeader>
          <CardContent>
            <PreviewView preview={preview} />
          </CardContent>
          <CardFooter className="flex flex-wrap gap-2">
            <Button
              onClick={() => file && importMutation.mutate(file)}
              disabled={!file || importMutation.isLoading}
              className="gap-2"
            >
              {importMutation.isLoading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Upload className="size-4" />
              )}
              Import and update the report
            </Button>
            <Button variant="outline" onClick={reset} disabled={importMutation.isLoading}>
              Choose another file
            </Button>
          </CardFooter>
        </Card>
      ) : null}

      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-foreground">
          Publisher Report, as Grab Travel sees it
        </h2>
        <AgodaPublisherReportView config={GRAB_TRAVEL_REPORT_CONFIG} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Upload history</CardTitle>
          <CardDescription>
            Every file uploaded, newest first. The newest one drives the report.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {importsQuery.isLoading ? (
            <LoadingSkeleton className="h-24 w-full" />
          ) : (importsQuery.data?.items.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing uploaded yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Uploaded</TableHead>
                  <TableHead>File</TableHead>
                  <TableHead className="text-right">Campaign rows</TableHead>
                  <TableHead className="text-right">Impressions</TableHead>
                  <TableHead className="text-right">Clicks</TableHead>
                  <TableHead className="text-right">Installs</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {importsQuery.data?.items.map((item, i) => (
                  <TableRow key={item.id}>
                    <TableCell className="whitespace-nowrap">
                      <p className="text-foreground">
                        {formatDate(item.created_at.slice(0, 10))}
                        {i === 0 ? (
                          <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                            In use
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.imported_by?.name || item.imported_by?.email || "Script"}
                      </p>
                    </TableCell>
                    <TableCell className="max-w-64">
                      <p className="truncate text-foreground" title={item.file_name}>
                        {item.file_name}
                      </p>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatInt(item.campaigns.length)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatInt(item.impressions)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatInt(item.clicks)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatInt(item.installs)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
