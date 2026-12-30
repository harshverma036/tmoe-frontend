"use client"

import { useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { AxiosError } from "axios"
import { Loader2 } from "lucide-react"
import toast from "react-hot-toast"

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
import { Textarea } from "@/components/ui/textarea"
import {
  brandOptionsQueryKey,
  fetchBrandOptions,
  updateAdminCampaign,
} from "@/lib/api/campaign"
import type { Campaign } from "@/lib/campaign.types"

/**
 * Admin-only editor. Works on a campaign at any stage (brief or operational,
 * any status); only changed fields are sent to PUT /campaign/:id/admin.
 */

type Values = {
  brand_profile_id: string
  name: string
  target_market: string
  target_category: string
  product_skus: string
  commerce_links: string
  description: string
  budget_min: string
  budget_max: string
  gmv_target: string
  roi_target: string
  content_type: string
  content_budget: string
  distribution_budget: string
  start_date: string
  end_date: string
}

function toDateInput(iso?: string | null) {
  return iso ? iso.slice(0, 10) : ""
}

function numStr(n?: number | null) {
  return n == null ? "" : String(n)
}

function toValues(c: Campaign): Values {
  return {
    brand_profile_id: c.brand_profile?.id ?? "",
    name: c.name ?? "",
    target_market: c.target_market ?? "",
    target_category: (c.target_category ?? []).join(", "),
    product_skus: (c.product_skus ?? []).join("\n"),
    commerce_links: (c.commerce_links ?? []).join("\n"),
    description: c.description ?? "",
    budget_min: numStr(c.budget_min),
    budget_max: numStr(c.budget_max),
    gmv_target: numStr(c.gmv_target),
    roi_target: numStr(c.roi_target),
    content_type: c.content_type ?? "",
    content_budget: numStr(c.content_budget),
    distribution_budget: numStr(c.distribution_budget),
    start_date: toDateInput(c.start_date),
    end_date: toDateInput(c.end_date),
  }
}

function splitList(value: string, separator: RegExp) {
  return value
    .split(separator)
    .map((s) => s.trim())
    .filter(Boolean)
}

function buildPatch(initial: Values, next: Values, isOperational: boolean) {
  const patch: Record<string, unknown> = {}
  const changed = (k: keyof Values) => initial[k] !== next[k]

  if (changed("brand_profile_id") && next.brand_profile_id)
    patch.brand_profile_id = next.brand_profile_id
  if (changed("name")) patch.name = next.name.trim()
  if (changed("target_market")) patch.target_market = next.target_market.trim()
  if (changed("target_category"))
    patch.target_category = splitList(next.target_category, /[,\n]/)
  if (changed("product_skus")) patch.product_skus = splitList(next.product_skus, /\n/)
  if (changed("commerce_links"))
    patch.commerce_links = splitList(next.commerce_links, /\n/)
  if (changed("description")) patch.description = next.description
  for (const k of ["budget_min", "budget_max", "gmv_target"] as const) {
    if (changed(k) && next[k].trim() !== "") patch[k] = Math.round(Number(next[k]))
  }
  if (changed("roi_target") && next.roi_target.trim() !== "")
    patch.roi_target = Number(next.roi_target)

  if (isOperational) {
    if (changed("content_type")) patch.content_type = next.content_type.trim()
    for (const k of ["content_budget", "distribution_budget"] as const) {
      if (changed(k) && next[k].trim() !== "") patch[k] = Math.round(Number(next[k]))
    }
    for (const k of ["start_date", "end_date"] as const) {
      if (changed(k)) patch[k] = next[k] || null
    }
  }
  return patch
}

export function AdminCampaignEditForm({
  campaign,
  onSuccess,
  onCancel,
}: {
  campaign: Campaign
  onSuccess: () => void
  onCancel: () => void
}) {
  const isOperational = Boolean(campaign.operational_at)
  const [initial] = useState(() => toValues(campaign))
  const [values, setValues] = useState(initial)

  const set =
    (k: keyof Values) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setValues((v) => ({ ...v, [k]: e.target.value }))

  const { data: brands = [], isLoading: brandsLoading } = useQuery({
    queryKey: brandOptionsQueryKey,
    queryFn: fetchBrandOptions,
  })
  // Keep the current brand selectable even if the list hasn't loaded or omits it.
  const brandOptions =
    campaign.brand_profile &&
    !brands.some((b) => b.id === campaign.brand_profile?.id)
      ? [
          {
            id: campaign.brand_profile.id,
            brand_name: campaign.brand_profile.brand_name,
          },
          ...brands,
        ]
      : brands
  const brandChanged = values.brand_profile_id !== initial.brand_profile_id

  const mutation = useMutation({
    mutationFn: (patch: Record<string, unknown>) =>
      updateAdminCampaign(campaign.id, patch),
    onSuccess: () => {
      toast.success("Campaign updated")
      onSuccess()
    },
    onError: (error: AxiosError<{ message?: string | string[] }>) => {
      const msg = error.response?.data?.message
      toast.error(
        (Array.isArray(msg) ? msg.join(", ") : msg) ?? "Could not update campaign",
      )
    },
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!values.name.trim() || !values.target_market.trim()) {
      toast.error("Name and target market are required")
      return
    }
    if (
      values.budget_min.trim() !== "" &&
      values.budget_max.trim() !== "" &&
      Number(values.budget_max) < Number(values.budget_min)
    ) {
      toast.error("Budget max must be at least budget min")
      return
    }
    const patch = buildPatch(initial, values, isOperational)
    if (Object.keys(patch).length === 0) {
      onCancel()
      return
    }
    mutation.mutate(patch)
  }

  const field = (
    k: keyof Values,
    label: string,
    props: React.ComponentProps<typeof Input> = {},
  ) => (
    <div className="space-y-1.5">
      <Label htmlFor={`admin-edit-${k}`}>{label}</Label>
      <Input id={`admin-edit-${k}`} value={values[k]} onChange={set(k)} {...props} />
    </div>
  )

  const area = (k: keyof Values, label: string, hint?: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`admin-edit-${k}`}>{label}</Label>
      <Textarea
        id={`admin-edit-${k}`}
        value={values[k]}
        onChange={set(k)}
        rows={3}
      />
      {hint ? <p className="text-muted-foreground text-xs">{hint}</p> : null}
    </div>
  )

  const number = { type: "number", min: 0, inputMode: "numeric" } as const

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="admin-edit-brand">Brand</Label>
        <Select
          value={values.brand_profile_id}
          onValueChange={(v) => setValues((s) => ({ ...s, brand_profile_id: v }))}
        >
          <SelectTrigger id="admin-edit-brand" className="w-full">
            <SelectValue placeholder={brandsLoading ? "Loading brands…" : "Select brand"} />
          </SelectTrigger>
          <SelectContent>
            {brandOptions.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                {b.brand_name || "Unnamed brand"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {brandChanged ? (
          <p className="text-amber-600 dark:text-amber-400 text-xs">
            The campaign and its promote links move to this brand, and the
            previous brand loses access. Performance will show this brand&apos;s
            report data.
          </p>
        ) : null}
      </div>
      {field("name", "Campaign name")}
      {field("target_market", "Target market")}
      {area("target_category", "Target categories", "Comma or line separated")}
      {area("product_skus", "Product SKUs", "One per line")}
      {area("commerce_links", "Commerce links", "One per line")}
      {area("description", "Description")}

      <div className="grid gap-4 sm:grid-cols-2">
        {field("budget_min", "Budget min (USD)", number)}
        {field("budget_max", "Budget max (USD)", number)}
        {field("gmv_target", "GMV target (USD)", number)}
        {field("roi_target", "ROI target", { ...number, step: "0.01" })}
      </div>

      {isOperational ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {field("content_budget", "Content budget (USD)", number)}
          {field("distribution_budget", "Distribution budget (USD)", number)}
          {field("content_type", "Content type")}
          <div className="hidden sm:block" />
          {field("start_date", "Start date", { type: "date" })}
          {field("end_date", "End date", { type: "date" })}
        </div>
      ) : null}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
          ) : null}
          Save changes
        </Button>
      </div>
    </form>
  )
}
