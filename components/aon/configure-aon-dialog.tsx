"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Copy, Loader2 } from "lucide-react"
import toast from "react-hot-toast"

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
  createAonAccount,
  updateAonAccount,
  type AonAccount,
} from "@/lib/api/aon"
import { fetchPublishersForAssignment } from "@/lib/api/publisher-search"
import appConfig from "@/lib/appConfig"

type ConfigureAonDialogProps = {
  onOpenChange: (open: boolean) => void
  accounts: AonAccount[]
  /** The setup to edit; null adds a publisher. */
  account: AonAccount | null
  onSaved: (account: AonAccount) => void
}

const splitIds = (value: string) =>
  value
    .split(/[\s,]+/)
    .map((id) => id.trim())
    .filter(Boolean)

/** Mount it only while open, so each opening starts from the saved values. */
export function ConfigureAonDialog({
  onOpenChange,
  accounts,
  account,
  onSaved,
}: ConfigureAonDialogProps) {
  const queryClient = useQueryClient()
  // After a publisher is added the dialog stays open on it, to show its webhook URL.
  const [saved, setSaved] = useState<AonAccount | null>(null)
  const editing = saved ?? account
  const [publisherId, setPublisherId] = useState("")
  const [apiKey, setApiKey] = useState("")
  const [placements, setPlacements] = useState(
    account?.placement_ids.join(", ") ?? ""
  )
  const [secret, setSecret] = useState("")
  const [autoSync, setAutoSync] = useState(account?.sync_enabled ?? true)

  const publishersQuery = useQuery({
    queryKey: ["aon", "publishers"],
    queryFn: () => fetchPublishersForAssignment({ limit: 500 }),
    enabled: !editing,
  })
  const configured = new Set(accounts.map((item) => item.publisher.id))
  const publishers = (publishersQuery.data?.items ?? []).filter(
    (publisher) => !configured.has(publisher.id)
  )

  const save = useMutation({
    mutationFn: () => {
      const shared = {
        placement_ids: splitIds(placements),
        webhook_secret: secret.trim() || undefined,
      }
      return editing
        ? updateAonAccount(editing.id, {
            ...shared,
            api_key: apiKey.trim() || undefined,
            sync_enabled: autoSync,
          })
        : createAonAccount({
            ...shared,
            publisher_profile_id: publisherId,
            api_key: apiKey.trim(),
          })
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: aonQueryKeys.accounts })
      onSaved(result)
      toast.success(
        editing ? "AON settings saved" : "AON connected. Now set up webhooks."
      )
      if (editing) {
        onOpenChange(false)
        return
      }
      setSaved(result)
      setApiKey("")
      setSecret("")
    },
    onError: (error) =>
      toast.error(aonErrorMessage(error, "Could not save the AON settings")),
  })

  const webhookUrl = editing
    ? `${appConfig.apiHost}${editing.webhook_path}`
    : null
  const isLocal = /\/\/(localhost|127\.)/.test(appConfig.apiHost)
  const canSave =
    !save.isPending && (editing !== null || (publisherId && apiKey.trim()))

  return (
    <Dialog open onOpenChange={(next) => !save.isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {editing ? `AON for ${editing.publisher.name}` : "Configure AON"}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? "Leave the key or secret empty to keep the saved one."
              : "Pick a publisher and paste its AON Live API key. The key is checked with AON, then stored encrypted."}
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          autoComplete="off"
          onSubmit={(event) => {
            event.preventDefault()
            if (canSave) save.mutate()
          }}
        >
          {!editing ? (
            <div className="space-y-2">
              <Label htmlFor="aon-publisher">Publisher</Label>
              <Select value={publisherId} onValueChange={setPublisherId}>
                <SelectTrigger id="aon-publisher" className="w-full">
                  <SelectValue
                    placeholder={
                      publishersQuery.isLoading
                        ? "Loading publishers…"
                        : publishersQuery.isError
                          ? "Could not load publishers"
                          : publishers.length
                            ? "Select a publisher"
                            : "Every publisher is already configured"
                    }
                  />
                </SelectTrigger>
                <SelectContent position="popper">
                  {publishers.map((publisher) => (
                    <SelectItem key={publisher.id} value={publisher.id}>
                      {publisher.name || publisher.user?.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="aon-key">Live API key</Label>
            <Input
              id="aon-key"
              type="password"
              autoComplete="new-password"
              placeholder={
                editing ? `Saved, ends in ${editing.api_key_last4}` : "aon_live_…"
              }
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              In AON&apos;s Developer Portal: your application, API &amp;
              Webhooks, API Keys.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="aon-placements">Placement IDs (optional)</Label>
            <Input
              id="aon-placements"
              placeholder="plc_A1b2C3d4E5f6G7h8, plc_…"
              value={placements}
              onChange={(event) => setPlacements(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Needed to search AON&apos;s offers. Separate several with commas.
            </p>
          </div>

          {webhookUrl ? (
            <div className="space-y-4 rounded-lg border border-border/70 p-3">
              <div className="space-y-2">
                <Label htmlFor="aon-webhook-url">Webhook URL</Label>
                <div className="flex gap-2">
                  <div className="min-w-0 flex-1">
                    <Input
                      id="aon-webhook-url"
                      readOnly
                      value={webhookUrl}
                      className="font-mono text-xs"
                      onFocus={(event) => event.target.select()}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    aria-label="Copy webhook URL"
                    onClick={() =>
                      navigator.clipboard
                        .writeText(webhookUrl)
                        .then(() => toast.success("Webhook URL copied"))
                        .catch(() => toast.error("Could not copy the URL"))
                    }
                  >
                    <Copy className="size-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  {isLocal
                    ? "This is a local address, which AON cannot reach. Copy the URL from the deployed admin panel."
                    : "Save this URL on the application's Webhooks page in AON, with the same signing secret as below."}
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="aon-secret">Webhook signing secret</Label>
                <Input
                  id="aon-secret"
                  type="password"
                  autoComplete="new-password"
                  placeholder={
                    editing?.webhook_configured
                      ? "Saved"
                      : "The secret saved in AON"
                  }
                  value={secret}
                  onChange={(event) => setSecret(event.target.value)}
                />
                {editing?.webhook_configured ? (
                  <p className="text-xs text-muted-foreground">
                    When changing it, save the new secret here first, then in
                    AON. The old one keeps working for 24 hours.
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          {editing ? (
            <div className="flex items-center gap-3">
              <Checkbox
                id="aon-auto-sync"
                checked={autoSync}
                onCheckedChange={(checked) => setAutoSync(checked === true)}
              />
              <Label htmlFor="aon-auto-sync">Sync every 2 hours</Label>
            </div>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={save.isPending}
              onClick={() => onOpenChange(false)}
            >
              {saved ? "Done" : "Cancel"}
            </Button>
            <Button type="submit" disabled={!canSave}>
              {save.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : null}
              {save.isPending ? "Checking with AON…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
