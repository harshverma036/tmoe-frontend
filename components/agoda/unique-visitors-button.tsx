"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Loader2, Users } from "lucide-react"
import toast from "react-hot-toast"

import { Button } from "@/components/ui/button"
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
import { formatInt } from "@/lib/agoda-format"
import {
  agodaQueryKeys,
  fetchAgodaManualStats,
  updateAgodaManualStats,
} from "@/lib/api/agoda"

/** The largest value the API stores. */
const MAX_VISITORS = 2_147_483_647

/** Shows the unique visitors figure; clicking it lets an admin type a new one. */
export function UniqueVisitorsButton() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState("")

  const statsQuery = useQuery({
    queryKey: agodaQueryKeys.manualStats,
    queryFn: fetchAgodaManualStats,
  })
  const visitors = statsQuery.data?.unique_visitors ?? null

  const save = useMutation({
    mutationFn: (unique_visitors: number) =>
      updateAgodaManualStats({ unique_visitors }),
    onSuccess: (stats) => {
      queryClient.setQueryData(agodaQueryKeys.manualStats, stats)
      toast.success("Unique visitors saved")
      setOpen(false)
    },
    onError: () => toast.error("Could not save unique visitors"),
  })

  const parsed = Number(value)
  const isValid =
    value.trim() !== "" &&
    Number.isInteger(parsed) &&
    parsed >= 0 &&
    parsed <= MAX_VISITORS

  const openDialog = () => {
    setValue(visitors === null ? "" : String(visitors))
    setOpen(true)
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="gap-2"
        disabled={!statsQuery.isSuccess}
        title={
          statsQuery.isError ? "Could not load unique visitors" : undefined
        }
        onClick={openDialog}
      >
        <Users className="size-4" /> Unique Visitors
        <span className="font-semibold tabular-nums">
          {visitors === null ? "–" : formatInt(visitors)}
        </span>
      </Button>

      <Dialog open={open} onOpenChange={(next) => !save.isPending && setOpen(next)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Unique Visitors</DialogTitle>
            <DialogDescription>
              Enter the number to show on the Agoda page.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (isValid && !save.isPending) save.mutate(parsed)
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="agoda-unique-visitors">Unique visitors</Label>
              <Input
                id="agoda-unique-visitors"
                type="number"
                min={0}
                max={MAX_VISITORS}
                step={1}
                autoFocus
                value={value}
                onChange={(event) => setValue(event.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={save.isPending}
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!isValid || save.isPending}>
                {save.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : null}
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
