"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { format } from "date-fns"
import { RefreshCw } from "lucide-react"
import toast from "react-hot-toast"

import { MetricCard } from "@/components/common/MetricCard"
import { TablePanel } from "@/components/common/TablePanel"
import { PageHeader } from "@/components/layout/page-header"
import { ReportRangeFilter } from "@/components/reports/report-range-filter"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { LoadingSkeleton } from "@/components/ui/loading-skeleton"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatInt, formatRange } from "@/lib/agoda-format"
import {
  fetchRakutenReport,
  initialRakutenRange,
  RAKUTEN_NETWORKS,
  RAKUTEN_RANGE_PRESETS,
  rakutenErrorMessage,
  rakutenReportKey,
  rakutenToday,
  type RakutenReport,
} from "@/lib/api/rakuten"
import { UserRole } from "@/lib/dashboard-nav"
import { useDashboardUserRole } from "@/lib/hooks/use-dashboard-user-role"
import type { ReportDateRange } from "@/lib/report-date-range"

function ReportView({ report }: { report: RakutenReport }) {
  const { totals } = report
  const currency = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: report.network.currency,
  })
  const money = (value: string) => currency.format(Number(value))

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Clicks" value={formatInt(totals.clicks)} />
        <MetricCard label="Orders" value={formatInt(totals.orders)} />
        <MetricCard
          label="Sales"
          value={money(totals.sales)}
          sublabel={`${money(totals.gross_sales)} before cancellations and returns`}
        />
        <MetricCard
          label="Commission"
          value={money(totals.commission)}
          sublabel={`${money(totals.gross_commission)} before cancellations and returns`}
        />
      </div>

      <TablePanel>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Advertiser</TableHead>
              <TableHead className="text-right">Impressions</TableHead>
              <TableHead className="text-right">Clicks</TableHead>
              <TableHead className="text-right">Orders</TableHead>
              <TableHead className="text-right">Gross sales</TableHead>
              <TableHead className="text-right">Sales</TableHead>
              <TableHead className="text-right">Gross commission</TableHead>
              <TableHead className="text-right">Commission</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.advertisers.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="h-24 text-center text-muted-foreground"
                >
                  No activity on this network in these dates.
                </TableCell>
              </TableRow>
            ) : (
              report.advertisers.map((row, index) => (
                <TableRow key={`${row.mid}-${index}`}>
                  <TableCell>
                    <p className="font-medium">{row.advertiser_name}</p>
                    <p className="text-xs text-muted-foreground">
                      MID {row.mid}
                    </p>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatInt(row.impressions)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatInt(row.clicks)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatInt(row.orders)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {money(row.gross_sales)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {money(row.sales)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {money(row.gross_commission)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {money(row.commission)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
          {report.advertisers.length > 1 ? (
            <TableFooter>
              <TableRow>
                <TableCell>Total</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatInt(totals.impressions)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatInt(totals.clicks)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatInt(totals.orders)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {money(totals.gross_sales)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {money(totals.sales)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {money(totals.gross_commission)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {money(totals.commission)}
                </TableCell>
              </TableRow>
            </TableFooter>
          ) : null}
        </Table>
      </TablePanel>
    </div>
  )
}

export default function RakutenPage() {
  const { role, isReady } = useDashboardUserRole()
  const isAdmin = isReady && role === UserRole.ADMIN
  const queryClient = useQueryClient()

  const [network, setNetwork] = useState(RAKUTEN_NETWORKS[0].id)
  const [range, setRange] = useState<ReportDateRange>(initialRakutenRange)

  const reportQuery = useQuery({
    queryKey: rakutenReportKey(network, range),
    queryFn: () => fetchRakutenReport(network, range),
    enabled: isAdmin,
    // The backend already retries Rakuten; asking again would only repeat the wait.
    retry: false,
  })
  const report = reportQuery.data

  const refresh = useMutation({
    mutationFn: (asked: { network: number; range: ReportDateRange }) =>
      fetchRakutenReport(asked.network, asked.range, true),
    onSuccess: (fresh, asked) => {
      queryClient.setQueryData(
        rakutenReportKey(asked.network, asked.range),
        fresh
      )
      if (!fresh.warning) toast.success("Figures updated from Rakuten")
    },
    onError: (error) =>
      toast.error(rakutenErrorMessage(error, "Could not update the figures")),
  })

  if (!isReady) return <LoadingSkeleton className="h-48 w-full" />
  if (role !== UserRole.ADMIN) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Rakuten</CardTitle>
          <CardDescription>
            The Rakuten report is available to admins only.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        breadcrumbs={
          <>
            TMOE Admin <span className="mx-1.5">/</span> Rakuten
          </>
        }
        title="Rakuten"
        description="Clicks, orders, sales and commission by advertiser, on the day Rakuten processed them. Updated daily; days are in GMT."
      />

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="rakuten-network">Network</Label>
          <Select
            value={String(network)}
            onValueChange={(value) => setNetwork(Number(value))}
          >
            <SelectTrigger id="rakuten-network" className="h-9 w-[190px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RAKUTEN_NETWORKS.map((item) => (
                <SelectItem key={item.id} value={String(item.id)}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <ReportRangeFilter
          value={range}
          onChange={setRange}
          initialPreset="past_30_days"
          presets={RAKUTEN_RANGE_PRESETS}
          getToday={rakutenToday}
          noFuture
        />
        <Button
          type="button"
          variant="outline"
          className="lg:ml-auto"
          disabled={refresh.isPending || reportQuery.isFetching}
          onClick={() => refresh.mutate({ network, range })}
        >
          <RefreshCw
            className={`size-4 ${refresh.isPending ? "animate-spin" : ""}`}
          />
          Refresh
        </Button>
      </div>

      {report ? (
        <div className="-mt-3 space-y-1 text-xs" role="status">
          <p className="text-muted-foreground">
            {formatRange(report.start_date, report.end_date)} · Updated{" "}
            {format(new Date(report.fetched_at), "dd MMM yyyy, HH:mm")}
            {report.is_final ? "" : " · Recent days can still change"}
          </p>
          {report.warning ? (
            <p className="text-destructive">
              Showing the last saved figures. {report.warning}
            </p>
          ) : null}
        </div>
      ) : null}

      {reportQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Could not load the Rakuten report
            </CardTitle>
            <CardDescription>
              {rakutenErrorMessage(
                reportQuery.error,
                "Check your connection and try again."
              )}
            </CardDescription>
            <Button
              type="button"
              variant="outline"
              className="mt-2 w-fit"
              onClick={() => reportQuery.refetch()}
            >
              Retry
            </Button>
          </CardHeader>
        </Card>
      ) : !report ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground" role="status">
            Loading. Dates opened for the first time come from Rakuten and can
            take up to 20 seconds.
          </p>
          <LoadingSkeleton className="h-64 w-full" />
        </div>
      ) : (
        <ReportView report={report} />
      )}
    </div>
  )
}
