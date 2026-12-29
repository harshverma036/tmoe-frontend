"use client"

import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { format } from "date-fns"
import { Plus, RefreshCw, Settings2, Trash2 } from "lucide-react"
import toast from "react-hot-toast"

import { AddAonOffersDialog } from "@/components/aon/add-aon-offers-dialog"
import { AonReportView } from "@/components/aon/aon-report-view"
import { ConfigureAonDialog } from "@/components/aon/configure-aon-dialog"
import { ConfirmDialog } from "@/components/common/ConfirmDialog"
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
  aonErrorMessage,
  aonQueryKeys,
  deleteAonAccount,
  fetchAonAccounts,
  fetchAonReport,
  fetchAonRuns,
  removeAonOffer,
  retryAonDelivery,
  startAonSync,
  type AonAccount,
  type AonOfferRow,
  type AonSyncRun,
  type AonWebhookDelivery,
} from "@/lib/api/aon"
import { UserRole } from "@/lib/dashboard-nav"
import { useDashboardUserRole } from "@/lib/hooks/use-dashboard-user-role"
import { presetRange, type ReportDateRange } from "@/lib/report-date-range"

const NO_ACCOUNTS: AonAccount[] = []

function syncText(run: AonSyncRun | undefined) {
  if (!run) return "Not synced yet"
  if (run.status === "RUNNING") {
    return run.days_total
      ? `Syncing day ${Math.min(run.days_done + 1, run.days_total)} of ${run.days_total}…`
      : "Syncing…"
  }
  const when = format(new Date(run.finished_at ?? run.started_at), "dd MMM, HH:mm")
  if (run.status === "FAILED") return `Sync failed ${when}: ${run.error}`
  if (run.status === "PARTIAL") return `Synced ${when}. ${run.error}`
  return `Synced ${when}`
}

export default function AonPage() {
  const { role, isReady } = useDashboardUserRole()
  const isAdmin = isReady && role === UserRole.ADMIN
  const queryClient = useQueryClient()

  const [pickedId, setPickedId] = useState("")
  const [range, setRange] = useState<ReportDateRange>(() =>
    presetRange("last_30_days", new Date())
  )
  const [dialog, setDialog] = useState<"add" | "edit" | "offers" | null>(null)
  const [removingOffer, setRemovingOffer] = useState<AonOfferRow | null>(null)
  const [removingAccount, setRemovingAccount] = useState(false)

  const accountsQuery = useQuery({
    queryKey: aonQueryKeys.accounts,
    queryFn: fetchAonAccounts,
    enabled: isAdmin,
  })
  const accounts = accountsQuery.data ?? NO_ACCOUNTS
  const account =
    accounts.find((item) => item.id === pickedId) ?? accounts[0] ?? null
  const accountId = account?.id ?? ""

  const runsQuery = useQuery({
    queryKey: aonQueryKeys.runs(accountId),
    queryFn: () => fetchAonRuns(accountId),
    enabled: accountId !== "",
    refetchInterval: (runs) =>
      runs?.[0]?.status === "RUNNING" ? 2000 : 60_000,
  })
  const lastRun = runsQuery.data?.[0]
  const running = lastRun?.status === "RUNNING"

  const reportQuery = useQuery({
    queryKey: aonQueryKeys.report(accountId, range),
    queryFn: () => fetchAonReport(accountId, range),
    enabled: accountId !== "",
  })
  const report = reportQuery.data

  // A finished run, manual or scheduled, means new figures.
  const finishedRunId = lastRun && !running ? lastRun.id : null
  useEffect(() => {
    if (!finishedRunId) return
    queryClient.invalidateQueries({ queryKey: aonQueryKeys.reports(accountId) })
  }, [finishedRunId, accountId, queryClient])

  const refreshReport = () =>
    queryClient.invalidateQueries({ queryKey: aonQueryKeys.reports(accountId) })

  const sync = useMutation({
    mutationFn: startAonSync,
    onSettled: (_run, _error, id) =>
      queryClient.invalidateQueries({ queryKey: aonQueryKeys.runs(id) }),
    onError: (error) =>
      toast.error(aonErrorMessage(error, "Could not start the sync")),
  })

  const removeOffer = useMutation({
    mutationFn: (offer: AonOfferRow) => removeAonOffer(accountId, offer.id),
    onSuccess: () => {
      setRemovingOffer(null)
      toast.success("Offer removed")
      refreshReport()
    },
    onError: (error) =>
      toast.error(aonErrorMessage(error, "Could not remove the offer")),
  })

  const retryDelivery = useMutation({
    mutationFn: (delivery: AonWebhookDelivery) =>
      retryAonDelivery(accountId, delivery.id),
    onSuccess: (delivery) => {
      if (delivery.status === "PROCESSED") toast.success("Webhook processed")
      else toast.error(delivery.error ?? "The webhook could not be processed")
      refreshReport()
    },
    onError: (error) =>
      toast.error(aonErrorMessage(error, "Could not retry the webhook")),
  })

  const removeAccount = useMutation({
    mutationFn: deleteAonAccount,
    onSuccess: () => {
      setRemovingAccount(false)
      setPickedId("")
      toast.success("AON removed for this publisher")
      queryClient.invalidateQueries({ queryKey: aonQueryKeys.accounts })
    },
    onError: (error) =>
      toast.error(aonErrorMessage(error, "Could not remove AON")),
  })

  if (!isReady) return <LoadingSkeleton className="h-48 w-full" />
  if (role !== UserRole.ADMIN) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>AON</CardTitle>
          <CardDescription>AON is available to admins only.</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        breadcrumbs={
          <>
            TMOE Admin <span className="mx-1.5">/</span> AON
          </>
        }
        title="AON"
        description="Clicks, conversions and earnings from Agent Offer Network, refreshed every 2 hours. All amounts in USD."
        actions={
          <Button
            type="button"
            size="sm"
            className="h-9 gap-2 rounded-xl px-4 shadow-none"
            onClick={() => setDialog("add")}
          >
            <Plus className="size-4" />
            Configure publisher
          </Button>
        }
      />

      {accountsQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Could not load AON</CardTitle>
            <CardDescription>
              {aonErrorMessage(
                accountsQuery.error,
                "Check your connection and try again."
              )}
            </CardDescription>
            <Button
              type="button"
              variant="outline"
              className="mt-2 w-fit"
              onClick={() => accountsQuery.refetch()}
            >
              Retry
            </Button>
          </CardHeader>
        </Card>
      ) : accountsQuery.isLoading ? (
        <LoadingSkeleton className="h-48 w-full" />
      ) : !account ? (
        <Card>
          <CardHeader>
            <CardTitle>No publisher configured yet</CardTitle>
            <CardDescription>
              Use Configure publisher to pick a publisher and save its AON Live
              API key.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="aon-account">Publisher</Label>
              <Select value={account.id} onValueChange={setPickedId}>
                <SelectTrigger id="aon-account" className="h-9 w-[220px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.publisher.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <ReportRangeFilter value={range} onChange={setRange} />
            <div className="flex flex-wrap gap-2 lg:ml-auto">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialog("offers")}
              >
                <Plus className="size-4" />
                Add offers
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialog("edit")}
              >
                <Settings2 className="size-4" />
                Settings
              </Button>
              <Button
                type="button"
                variant="outline"
                aria-label={`Remove AON for ${account.publisher.name}`}
                onClick={() => setRemovingAccount(true)}
              >
                <Trash2 className="size-4" />
              </Button>
              <Button
                type="button"
                disabled={running || sync.isPending}
                onClick={() => sync.mutate(account.id)}
              >
                <RefreshCw
                  className={`size-4 ${running ? "animate-spin" : ""}`}
                />
                Sync now
              </Button>
            </div>
          </div>

          <p
            role="status"
            className={`-mt-3 text-xs ${lastRun?.status === "FAILED" ? "text-destructive" : "text-muted-foreground"}`}
          >
            {syncText(lastRun)}
            {account.sync_enabled ? "" : " · Automatic sync is off"}
            {" · "}
            {!account.webhook_configured
              ? "Webhooks not set up: add the signing secret in Settings"
              : account.last_webhook_at
                ? `Last webhook ${format(new Date(account.last_webhook_at), "dd MMM, HH:mm")}`
                : "Waiting for the first webhook"}
          </p>

          {reportQuery.isError ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Could not load the report
                </CardTitle>
                <CardDescription>
                  {aonErrorMessage(reportQuery.error, "Try again.")}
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
            <LoadingSkeleton className="h-64 w-full" />
          ) : (
            <AonReportView
              key={account.id}
              report={report}
              onRemoveOffer={setRemovingOffer}
              onRetryDelivery={(delivery) => retryDelivery.mutate(delivery)}
              retryingId={
                retryDelivery.isLoading
                  ? retryDelivery.variables?.id
                  : undefined
              }
            />
          )}
        </>
      )}

      {dialog === "add" || (dialog === "edit" && account) ? (
        <ConfigureAonDialog
          onOpenChange={(open) => !open && setDialog(null)}
          accounts={accounts}
          account={dialog === "edit" ? account : null}
          onSaved={(saved) => setPickedId(saved.id)}
        />
      ) : null}

      {dialog === "offers" && account ? (
        <AddAonOffersDialog
          onOpenChange={(open) => !open && setDialog(null)}
          account={account}
          placementIds={[
            ...new Set([
              ...account.placement_ids,
              ...(report?.offers.map((offer) => offer.placement_id) ?? []),
            ]),
          ]}
          onAdded={() => {
            refreshReport()
            if (!running) sync.mutate(account.id)
          }}
        />
      ) : null}

      <ConfirmDialog
        open={removingOffer !== null}
        onOpenChange={(open) => {
          if (!open && !removeOffer.isPending) setRemovingOffer(null)
        }}
        title="Stop tracking this offer?"
        description={`${removingOffer?.title ?? removingOffer?.offer_id ?? "The offer"} and its figures leave this report. You can add it again later.`}
        confirmLabel="Stop tracking"
        confirmVariant="destructive"
        isPending={removeOffer.isPending}
        onConfirm={() => removingOffer && removeOffer.mutate(removingOffer)}
      />
      <ConfirmDialog
        open={removingAccount}
        onOpenChange={(open) => {
          if (!removeAccount.isPending) setRemovingAccount(open)
        }}
        title={`Remove AON for ${account?.publisher.name ?? "this publisher"}?`}
        description="Its API key and signing secret are deleted, and syncs and webhooks stop. Figures come back if you configure it again."
        confirmLabel="Remove"
        confirmVariant="destructive"
        isPending={removeAccount.isPending}
        onConfirm={() => account && removeAccount.mutate(account.id)}
      />
    </div>
  )
}
