"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AxiosError } from "axios"
import { Loader2 } from "lucide-react"
import { useMemo, useState } from "react"
import toast from "react-hot-toast"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  adminBrandsQueryKey,
  adminUserQueryKey,
  type AdminUserDetail,
  listBrandHierarchy,
  subBrandCandidates,
  updateUserByAdmin,
} from "@/lib/api/admin-users"

type ApiError = AxiosError<{ message?: string | string[] }>

function errorMessage(error: ApiError, fallback: string) {
  const message = error.response?.data?.message
  return (Array.isArray(message) ? message[0] : message) ?? fallback
}

function sameSet(a: string[], b: string[]) {
  return a.length === b.length && a.every((id) => b.includes(id))
}

type BrandHierarchyFormProps = {
  user: AdminUserDetail
  onSaved: () => void
}

/**
 * Picks the sub-brands of the brand being edited, which is the parent. A parent brand's account
 * sees its sub-brands' campaigns and reports.
 */
export function BrandHierarchyForm({ user, onSaved }: BrandHierarchyFormProps) {
  const queryClient = useQueryClient()
  const profile = user.brandProfiles

  const currentParent = profile?.parent_brand ?? null
  const savedSubs = useMemo(
    () => profile?.sub_brands.map((sub) => sub.id) ?? [],
    [profile]
  )
  const [subIds, setSubIds] = useState<string[]>(savedSubs)
  const [filter, setFilter] = useState("")

  const { data: brands = [], isLoading } = useQuery({
    queryKey: adminBrandsQueryKey,
    queryFn: listBrandHierarchy,
    enabled: Boolean(profile),
  })

  const { mutate, isPending } = useMutation({
    mutationFn: () =>
      updateUserByAdmin(user.id, {
        sub_brand_ids: subIds,
        // A sub-brand that is given sub-brands becomes a top-level parent brand.
        ...(currentParent && subIds.length > 0
          ? { parent_brand_id: null }
          : {}),
      }),
    onSuccess: () => {
      toast.success("Brand hierarchy updated")
      queryClient.invalidateQueries({ queryKey: adminUserQueryKey(user.id) })
      queryClient.invalidateQueries({ queryKey: adminBrandsQueryKey })
      onSaved()
    },
    onError: (error: ApiError) =>
      toast.error(errorMessage(error, "Could not update the brand hierarchy")),
  })

  if (!profile) {
    return (
      <p className="text-xs text-muted-foreground">
        Save a brand name for this account before linking it to other brands.
      </p>
    )
  }

  const term = filter.trim().toLowerCase()
  const selectable = new Set(
    subBrandCandidates(brands, profile.id).map((brand) => brand.id)
  )
  const nameById = new Map(brands.map((brand) => [brand.id, brand.brand_name]))
  /** Why a brand cannot be ticked here, or null when it can. */
  const blockedReason = (brand: (typeof brands)[number]) => {
    if (selectable.has(brand.id)) return null
    if (brand.sub_brand_count > 0) {
      return `Has ${brand.sub_brand_count} sub-brand${brand.sub_brand_count === 1 ? "" : "s"} of its own`
    }
    if (brand.parent_brand_id) {
      return `Already a sub-brand of ${nameById.get(brand.parent_brand_id) ?? "another brand"}`
    }
    return "Not available"
  }
  const subOptions = brands
    .filter((brand) => brand.id !== profile.id)
    .filter(
      (brand) =>
        !term ||
        brand.brand_name.toLowerCase().includes(term) ||
        brand.user.email.toLowerCase().includes(term)
    )
    // Ticked brands first, then the ones that can be ticked, then the unavailable ones.
    .sort((a, b) => {
      const rank = (id: string) =>
        subIds.includes(id) ? 0 : selectable.has(id) ? 1 : 2
      return rank(a.id) - rank(b.id)
    })
  const hasSubBrands = subIds.length > 0
  const isDirty = !sameSet(subIds, savedSubs)
  const disabled = isPending || isLoading

  return (
    <div className="grid gap-4">
      <div className="grid gap-1">
        <h3 className="text-sm font-semibold">Brand hierarchy</h3>
        <p className="text-xs text-muted-foreground">
          A parent brand sees the campaigns and reports of its sub-brands. Each
          sub-brand keeps its own login and only sees its own data.
        </p>
      </div>

      {currentParent ? (
        <p className="rounded-md border border-border/80 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          {profile.brand_name} is currently a sub-brand of{" "}
          {currentParent.brand_name}. Saving sub-brands for it removes it from{" "}
          {currentParent.brand_name} and makes it a parent brand.
        </p>
      ) : null}

      <div className="grid gap-2">
        <Label>
          Sub-brands of {profile.brand_name}
          {hasSubBrands ? ` (${subIds.length} selected)` : ""}
        </Label>
        <Input
          placeholder="Filter brands"
          value={filter}
          disabled={disabled}
          onChange={(event) => setFilter(event.target.value)}
        />
        <div className="max-h-48 overflow-y-auto rounded-md border border-border/80">
          {isLoading ? (
            <div className="flex items-center gap-2 p-3 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Loading brands…
            </div>
          ) : subOptions.length === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">
              {term
                ? "No brands match this filter."
                : "There are no other brands yet."}
            </p>
          ) : (
            subOptions.map((brand) => {
              const id = `sub-brand-${brand.id}`
              const checked = subIds.includes(brand.id)
              const reason = checked ? null : blockedReason(brand)
              return (
                <label
                  key={brand.id}
                  htmlFor={id}
                  className={
                    reason
                      ? "flex cursor-not-allowed items-center gap-3 border-b border-border/60 px-3 py-2 opacity-60 last:border-b-0"
                      : "flex cursor-pointer items-center gap-3 border-b border-border/60 px-3 py-2 last:border-b-0 hover:bg-muted/40"
                  }
                >
                  <Checkbox
                    id={id}
                    checked={checked}
                    disabled={isPending || Boolean(reason)}
                    onCheckedChange={(value) =>
                      setSubIds((current) =>
                        value === true
                          ? [...current, brand.id]
                          : current.filter((sub) => sub !== brand.id)
                      )
                    }
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">
                      {brand.brand_name}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {reason
                        ? `${brand.user.email} · ${reason}`
                        : brand.user.email}
                    </span>
                  </span>
                </label>
              )
            })
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          Tick the brands that belong under {profile.brand_name}, then save.
          Unticking a brand makes it a top-level brand again. A brand already
          under another parent has to be removed there first.
        </p>
      </div>

      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          disabled={disabled || !isDirty}
          onClick={() => mutate()}
        >
          {isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Saving…
            </>
          ) : (
            "Save sub-brands"
          )}
        </Button>
      </div>
    </div>
  )
}
