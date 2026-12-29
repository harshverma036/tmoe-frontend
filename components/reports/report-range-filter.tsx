"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  customRangeError,
  presetRange,
  REPORT_RANGE_PRESETS,
  toApiDate,
  type ReportDateRange,
} from "@/lib/report-date-range"

export type RangePresetOption = {
  value: string
  label: string
  range: (today: Date) => ReportDateRange
}

const CUSTOM = "custom"

const DEFAULT_PRESETS: RangePresetOption[] = REPORT_RANGE_PRESETS.flatMap(
  ({ value, label }) =>
    value === "custom"
      ? []
      : [{ value, label, range: (today: Date) => presetRange(value, today) }]
)

type ReportRangeFilterProps = {
  /** The range the report is showing. */
  value: ReportDateRange
  onChange: (range: ReportDateRange) => void
  /** The preset the page starts on; the page's initial `value` must match it. */
  initialPreset?: string
  /** The page's own presets, offered above Custom range. */
  presets?: RangePresetOption[]
  /** The current day, when the report's days do not follow local time. */
  getToday?: () => Date
  /** Refuse custom dates after today. */
  noFuture?: boolean
}

const localToday = () => new Date()

/**
 * Date range picker for the Reports page: a preset applies as soon as it is picked; a custom
 * range applies on Apply, so the report is not fetched for every half-typed date.
 */
export function ReportRangeFilter({
  value,
  onChange,
  initialPreset = "last_30_days",
  presets = DEFAULT_PRESETS,
  getToday = localToday,
  noFuture = false,
}: ReportRangeFilterProps) {
  const [preset, setPreset] = useState(initialPreset)
  const [draft, setDraft] = useState<ReportDateRange>(value)

  const latest = noFuture ? toApiDate(getToday()) : "9999-12-31"
  const error =
    customRangeError(draft) ??
    (draft.end_date > latest ? "The end date cannot be in the future." : null)
  const unchanged =
    draft.start_date === value.start_date && draft.end_date === value.end_date

  const pickPreset = (next: string) => {
    setPreset(next)
    const option = presets.find((item) => item.value === next)
    if (!option) {
      // Start from the dates on screen, so switching to Custom changes nothing by itself.
      setDraft(value)
      return
    }
    onChange(option.range(getToday()))
  }

  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="report-range">Date range</Label>
        <Select
          value={preset}
          onValueChange={pickPreset}
        >
          <SelectTrigger id="report-range" className="h-9 w-[170px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {presets.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
            <SelectItem value={CUSTOM}>Custom range</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {preset === CUSTOM ? (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="report-start">Start</Label>
            <Input
              id="report-start"
              type="date"
              value={draft.start_date}
              max={draft.end_date || latest}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, start_date: event.target.value }))
              }
              className="w-42"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="report-end">End</Label>
            <Input
              id="report-end"
              type="date"
              value={draft.end_date}
              min={draft.start_date || undefined}
              max={latest}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, end_date: event.target.value }))
              }
              className="w-42"
            />
          </div>
          <Button
            type="button"
            onClick={() => onChange(draft)}
            disabled={error !== null || unchanged}
          >
            Apply
          </Button>
          {error ? (
            // order-last keeps the filter bar's other controls on one row above the message.
            <p className="order-last basis-full text-xs text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </>
      ) : null}
    </>
  )
}
