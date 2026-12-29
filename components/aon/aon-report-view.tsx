"use client"

import { useState } from "react"
import { format } from "date-fns"
import { Trash2 } from "lucide-react"

import { FilterTabs } from "@/components/common/FilterTabs"
import { MetricCard } from "@/components/common/MetricCard"
import { StatusBadge } from "@/components/common/StatusBadge"
import { TablePanel } from "@/components/common/TablePanel"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatInt, formatUsd } from "@/lib/agoda-format"
import type {
  AonEarningStatus,
  AonOfferRow,
  AonReport,
  AonWebhookDelivery,
} from "@/lib/api/aon"

const PAGE_SIZE = 25

const EARNING_BADGE: Record<
  AonEarningStatus,
  { label: string; variant: "info" | "warning" | "success" | "danger" }
> = {
  CONFIRMED: { label: "Confirmed", variant: "warning" },
  AVAILABLE: { label: "Available", variant: "info" },
  PAID_OUT: { label: "Paid out", variant: "success" },
  REJECTED: { label: "Rejected", variant: "danger" },
}

const DELIVERY_BADGE: Record<
  AonWebhookDelivery["status"],
  { label: string; variant: "warning" | "success" | "danger" }
> = {
  RECEIVED: { label: "Pending", variant: "warning" },
  PROCESSED: { label: "Done", variant: "success" },
  FAILED: { label: "Failed", variant: "danger" },
}

const usd = (value: string) => formatUsd(Number(value))
const words = (value: string) => value.replaceAll("_", " ")
const dateTime = (value: string) => format(new Date(value), "dd MMM yyyy, HH:mm")
/** A UTC day, shown as written rather than shifted into local time. */
const day = (value: string) =>
  format(new Date(`${value}T00:00:00`), "dd MMM yyyy")

type View = "offers" | "daily" | "earnings" | "events" | "deliveries"

type AonReportViewProps = {
  report: AonReport
  onRemoveOffer: (offer: AonOfferRow) => void
  onRetryDelivery: (delivery: AonWebhookDelivery) => void
  /** The webhook call being retried now. */
  retryingId?: string
}

export function AonReportView({
  report,
  onRemoveOffer,
  onRetryDelivery,
  retryingId,
}: AonReportViewProps) {
  const [view, setView] = useState<View>("offers")
  const [page, setPage] = useState(0)

  const earning = (status: AonEarningStatus) =>
    report.earnings_by_status.find((row) => row.status === status)
  const paid = earning("PAID_OUT")
  const available = earning("AVAILABLE")

  const pageCount = Math.max(1, Math.ceil(report.offers.length / PAGE_SIZE))
  const current = Math.min(page, pageCount - 1)
  const offers = report.offers.slice(
    current * PAGE_SIZE,
    (current + 1) * PAGE_SIZE
  )

  const empty = (columns: number, message: string) => (
    <TableRow>
      <TableCell
        colSpan={columns}
        className="h-24 text-center whitespace-normal text-muted-foreground"
      >
        {message}
      </TableCell>
    </TableRow>
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Clicks"
          value={formatInt(report.totals.clicks)}
          sublabel="From AON reporting"
        />
        <MetricCard
          label="Conversions"
          value={formatInt(report.totals.conversions)}
          sublabel="From AON reporting"
        />
        <MetricCard
          label="Estimated earnings"
          value={usd(report.totals.earnings_usd)}
          sublabel="From AON reporting"
        />
        <MetricCard
          label="Paid out"
          value={usd(paid?.amount_usd ?? "0")}
          sublabel={`From webhooks · ${usd(available?.amount_usd ?? "0")} available`}
        />
      </div>

      <TablePanel
        toolbar={
          <FilterTabs
            label="AON data"
            tabs={[
              { value: "offers", label: "Offers", count: report.offers.length },
              { value: "daily", label: "By day" },
              { value: "earnings", label: "Earnings" },
              { value: "events", label: "Webhook log" },
              { value: "deliveries", label: "Webhook calls" },
            ]}
            value={view}
            onChange={setView}
          />
        }
        footer={
          view === "offers" && pageCount > 1 ? (
            <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
              <span>
                Page {current + 1} of {pageCount}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={current === 0}
                  onClick={() => setPage(current - 1)}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={current >= pageCount - 1}
                  onClick={() => setPage(current + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : undefined
        }
      >
        {view === "offers" ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Offer</TableHead>
                <TableHead>Placement</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Clicks</TableHead>
                <TableHead className="text-right">Conversions</TableHead>
                <TableHead className="text-right">Est. earnings</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {offers.length === 0
                ? empty(7, "No offers tracked yet. Add some to get figures.")
                : offers.map((offer) => (
                    <TableRow key={offer.id}>
                      <TableCell className="max-w-80 whitespace-normal">
                        <p className="font-medium">
                          {offer.title ?? offer.offer_id}
                        </p>
                        {offer.entity_name ? (
                          <p className="text-xs text-muted-foreground">
                            {offer.entity_name}
                          </p>
                        ) : null}
                        {offer.last_error ? (
                          <p className="text-xs text-destructive">
                            {offer.last_error}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {offer.placement_id}
                      </TableCell>
                      <TableCell>
                        {offer.offer_status ? (
                          <StatusBadge
                            label={words(offer.offer_status)}
                            variant={
                              offer.offer_status === "active"
                                ? "success"
                                : "muted"
                            }
                          />
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatInt(offer.clicks)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatInt(offer.conversions)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {usd(offer.earnings_usd)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={`Stop tracking ${offer.title ?? offer.offer_id}`}
                          onClick={() => onRemoveOffer(offer)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        ) : view === "daily" ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Day (UTC)</TableHead>
                <TableHead className="text-right">Clicks</TableHead>
                <TableHead className="text-right">Conversions</TableHead>
                <TableHead className="text-right">Est. earnings</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.daily.length === 0
                ? empty(4, "No activity in this range.")
                : report.daily.map((row) => (
                    <TableRow key={row.date}>
                      <TableCell>{day(row.date)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatInt(row.clicks)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatInt(row.conversions)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {usd(row.earnings_usd)}
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        ) : view === "earnings" ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Updated</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Offer</TableHead>
                <TableHead>Sub IDs</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.earnings.length === 0
                ? empty(5, "No earnings received by webhook in this range.")
                : report.earnings.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{dateTime(row.occurred_at)}</TableCell>
                      <TableCell>
                        <StatusBadge {...EARNING_BADGE[row.status]} />
                        {row.reason ? (
                          <span className="ml-2 text-xs text-muted-foreground">
                            {words(row.reason)}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {row.offer_id}
                      </TableCell>
                      <TableCell>
                        {row.sub_ids.filter(Boolean).join(", ") || "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {usd(row.amount_usd)}
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        ) : view === "deliveries" ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Received</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Called URL</TableHead>
                <TableHead className="text-right">Events</TableHead>
                <TableHead className="text-right">Tries</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.webhook_deliveries.length === 0
                ? empty(6, "No webhook calls received in this range.")
                : report.webhook_deliveries.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{dateTime(row.received_at)}</TableCell>
                      <TableCell className="max-w-80 whitespace-normal">
                        <span className="inline-flex flex-wrap items-center gap-2">
                          <StatusBadge {...DELIVERY_BADGE[row.status]} />
                          {row.is_test ? (
                            <StatusBadge label="Test" variant="muted" />
                          ) : null}
                        </span>
                        {row.error ? (
                          <p className="mt-1 text-xs break-words text-destructive">
                            {row.error}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="max-w-80 font-mono text-xs break-all whitespace-normal">
                        {row.url}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatInt(row.event_count)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatInt(row.attempts)}
                      </TableCell>
                      <TableCell className="text-right">
                        {row.status === "PROCESSED" ? null : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={retryingId !== undefined}
                            onClick={() => onRetryDelivery(row)}
                          >
                            {retryingId === row.id ? "Retrying…" : "Retry"}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Received</TableHead>
                <TableHead>Event</TableHead>
                <TableHead>Offer</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.webhook_events.length === 0
                ? empty(4, "No webhooks received in this range.")
                : report.webhook_events.map((event) => (
                    <TableRow key={event.id}>
                      <TableCell>{dateTime(event.received_at)}</TableCell>
                      <TableCell>
                        <span className="inline-flex flex-wrap items-center gap-2">
                          {words(event.event_type)}
                          {event.is_test ? (
                            <StatusBadge label="Test" variant="muted" />
                          ) : null}
                          {event.error ? (
                            <span className="text-xs text-destructive">
                              Not applied: {event.error}
                            </span>
                          ) : null}
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {event.offer_id ?? "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {event.amount ? usd(event.amount) : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        )}
      </TablePanel>
    </div>
  )
}
