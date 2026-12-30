"use client"

import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { Loader2, Search } from "lucide-react"
import toast from "react-hot-toast"

import { FilterTabs } from "@/components/common/FilterTabs"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  addAonOffers,
  aonErrorMessage,
  searchAonOffers,
  type AonAccount,
  type AonOfferItem,
  type AonSearchOffer,
} from "@/lib/api/aon"

type AddAonOffersDialogProps = {
  onOpenChange: (open: boolean) => void
  account: AonAccount
  /** Placement ids to suggest: the configured ones and those of tracked offers. */
  placementIds: string[]
  onAdded: () => void
}

/** One offer per line: a `/static/…` link, or an offer id with the placement from the field above. */
function parseLines(text: string, placementId: string): AonOfferItem[] {
  return text
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((value) =>
      /^https?:\/\//i.test(value)
        ? { offer_link: value }
        : { placement_id: placementId, offer_id: value }
    )
}

/** Mount it only while open. */
export function AddAonOffersDialog({
  onOpenChange,
  account,
  placementIds,
  onAdded,
}: AddAonOffersDialogProps) {
  const [mode, setMode] = useState<"search" | "paste">("search")
  const [placementId, setPlacementId] = useState(placementIds[0] ?? "")
  const [text, setText] = useState("")
  const [pasted, setPasted] = useState("")
  const [selected, setSelected] = useState<string[]>([])
  const [results, setResults] = useState<{
    offers: AonSearchOffer[]
    next_cursor: string | null
    /** What was searched, so a page more or an add matches these results, not the edited fields. */
    query: { placement_id: string; text: string }
  } | null>(null)
  const [rejected, setRejected] = useState<
    { item: string; code: string; message: string }[]
  >([])

  const search = useMutation({
    mutationFn: async (more: boolean) => {
      const query =
        more && results
          ? results.query
          : { placement_id: placementId.trim(), text: text.trim() }
      const page = await searchAonOffers(account.id, {
        ...query,
        cursor: more ? (results?.next_cursor ?? undefined) : undefined,
      })
      return { ...page, query, more }
    },
    onSuccess: ({ more, offers, next_cursor, query }) => {
      const kept = more ? (results?.offers ?? []) : []
      const seen = new Set(kept.map((offer) => offer.offer_id))
      setResults({
        offers: [
          ...kept,
          ...offers.filter((offer) => !seen.has(offer.offer_id)),
        ],
        next_cursor,
        query,
      })
      if (!more) setSelected([])
    },
    onError: (error) =>
      toast.error(aonErrorMessage(error, "Could not search AON's offers")),
  })

  const add = useMutation({
    mutationFn: (items: AonOfferItem[]) =>
      addAonOffers(account.id, { items, from_search: mode === "search" }),
    onSuccess: (result) => {
      setRejected(result.rejected)
      if (result.tracked) {
        toast.success(
          `${result.tracked} ${result.tracked === 1 ? "offer" : "offers"} added`
        )
        onAdded()
      }
      if (!result.rejected.length) onOpenChange(false)
    },
    onError: (error) =>
      toast.error(aonErrorMessage(error, "Could not add the offers")),
  })

  const pastedItems = parseLines(pasted, placementId.trim())
  const needsPlacement = pastedItems.some((item) => "offer_id" in item)
  const items: AonOfferItem[] =
    mode === "search"
      ? selected.map((offer_id) => ({
          placement_id: results?.query.placement_id ?? "",
          offer_id,
        }))
      : pastedItems
  const canAdd =
    items.length > 0 &&
    items.length <= 500 &&
    !add.isPending &&
    (mode === "search" || !needsPlacement || placementId.trim() !== "")

  return (
    <Dialog open onOpenChange={(next) => !add.isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add offers to track</DialogTitle>
          <DialogDescription>
            AON reports only on offers you name. Offers that earn through
            webhooks are added on their own.
          </DialogDescription>
        </DialogHeader>

        <FilterTabs
          label="How to add offers"
          tabs={[
            { value: "search", label: "Search AON" },
            { value: "paste", label: "Paste links or IDs" },
          ]}
          value={mode}
          onChange={(next) => {
            setMode(next)
            setRejected([])
          }}
        />

        <div className="min-w-0 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="aon-offer-placement">Placement ID</Label>
            <Input
              id="aon-offer-placement"
              list="aon-placement-options"
              placeholder="plc_…"
              value={placementId}
              onChange={(event) => setPlacementId(event.target.value)}
            />
            <datalist id="aon-placement-options">
              {placementIds.map((id) => (
                <option key={id} value={id} />
              ))}
            </datalist>
          </div>

          {mode === "search" ? (
            <>
              <form
                className="flex gap-2"
                onSubmit={(event) => {
                  event.preventDefault()
                  search.mutate(false)
                }}
              >
                <div className="min-w-0 flex-1">
                  <Input
                    aria-label="Search offers"
                    placeholder="e.g. wireless headphones"
                    maxLength={200}
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  variant="outline"
                  disabled={
                    search.isPending || !text.trim() || !placementId.trim()
                  }
                >
                  {search.isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Search className="size-4" />
                  )}
                  Search
                </Button>
              </form>

              {results?.offers.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  AON has no offers for “{results.query.text}”.
                </p>
              ) : null}
              {results?.offers.length ? (
                <ul className="max-h-80 divide-y divide-border/60 overflow-y-auto rounded-lg border border-border/70">
                  {results.offers.map((offer) => (
                    <li key={offer.offer_id}>
                      <label className="flex cursor-pointer items-start gap-3 p-3 hover:bg-muted/40">
                        <Checkbox
                          className="mt-0.5"
                          checked={selected.includes(offer.offer_id)}
                          onCheckedChange={(checked) =>
                            setSelected((prev) =>
                              checked === true
                                ? [...prev, offer.offer_id]
                                : prev.filter((id) => id !== offer.offer_id)
                            )
                          }
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium">
                            {offer.title}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {[
                              offer.entity_name,
                              offer.price
                                ? `${offer.price.amount} ${offer.price.currency}`
                                : null,
                              ...offer.commissions.map(
                                (goal) =>
                                  `${goal.label} per ${goal.event.replaceAll("_", " ")}`
                              ),
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              ) : null}
              {results?.next_cursor ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={search.isPending}
                  onClick={() => search.mutate(true)}
                >
                  Show more
                </Button>
              ) : null}
            </>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="aon-offer-lines">Offer links or offer IDs</Label>
              <Textarea
                id="aon-offer-lines"
                rows={6}
                className="font-mono text-xs"
                placeholder={
                  "https://aon.link/static/…\n7d45b8ac-27bb-4d8f-9d32-68a9ac01a012"
                }
                value={pasted}
                onChange={(event) => setPasted(event.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                One per line, up to 500. Offer IDs need the placement ID above;
                links do not.
              </p>
            </div>
          )}

          {rejected.length ? (
            <div
              role="alert"
              className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-destructive/30 p-3 text-xs"
            >
              <p className="font-medium text-destructive">
                AON refused {rejected.length}{" "}
                {rejected.length === 1 ? "offer" : "offers"}
              </p>
              {rejected.map((row) => (
                <p key={row.item} className="break-all text-muted-foreground">
                  {row.item}: {row.message || row.code}
                </p>
              ))}
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={add.isPending}
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
          <Button
            type="button"
            disabled={!canAdd}
            onClick={() => add.mutate(items)}
          >
            {add.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            {items.length
              ? `Add ${items.length} ${items.length === 1 ? "offer" : "offers"}`
              : "Add offers"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
