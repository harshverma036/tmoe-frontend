"use client"

import { yupResolver } from "@hookform/resolvers/yup"
import { useMutation } from "@tanstack/react-query"
import { AxiosError } from "axios"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { useState } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import toast from "react-hot-toast"
import * as yup from "yup"

import { ToggleStringMultiSelect } from "@/components/settings/toggle-string-multi-select"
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
import { Textarea } from "@/components/ui/textarea"
import {
  compactPayload,
  createPublisherByAdmin,
} from "@/lib/api/admin-users"
import {
  PUBLISHER_CONTENT_CATEGORIES,
  PUBLISHER_REGIONS,
} from "@/lib/constants/publisher-profile-options"

/** Empty number inputs become undefined instead of failing as NaN. */
const optionalCount = yup
  .number()
  .transform((value, original) =>
    original === "" || original == null || Number.isNaN(value) ? undefined : value
  )
  .integer("Enter a whole number")
  .min(0, "Cannot be negative")
  .optional()

const schema = yup.object({
  name: yup.string().trim().min(2, "Enter the contact's name").required("Contact name is required"),
  email: yup.string().trim().email("Enter a valid email").required("Email is required"),
  password: yup
    .string()
    .optional()
    .test(
      "min",
      "Password must be at least 8 characters",
      (value) => !value || value.length >= 8
    ),
  publication_name: yup.string().trim().required("Publication name is required"),
  website_url: yup.string().trim().url("Enter a full URL, e.g. https://example.com").required("Website URL is required"),
  description: yup.string().trim().optional(),
  regions_covered: yup.array(yup.string().required()).default([]),
  content_categories: yup.array(yup.string().required()).default([]),
  monthly_sessions: optionalCount,
  page_views: optionalCount,
  rss_feed_url: yup.string().trim().url("Enter a full URL").optional(),
})

type FormValues = yup.InferType<typeof schema>

const defaultValues = {
  name: "",
  email: "",
  password: "",
  publication_name: "",
  website_url: "",
  description: "",
  regions_covered: [],
  content_categories: [],
  monthly_sessions: undefined,
  page_views: undefined,
  rss_feed_url: "",
}

type AddPublisherDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: () => void
}

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}

export function AddPublisherDialog({ open, onOpenChange, onCreated }: AddPublisherDialogProps) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues,
    resolver: yupResolver(schema),
    mode: "onTouched",
  })

  const [showPassword, setShowPassword] = useState(false)
  const password = useWatch({ control, name: "password" })
  const settingPassword = Boolean(password)

  const { mutate, isPending } = useMutation({
    mutationFn: (values: FormValues) => createPublisherByAdmin(compactPayload(values)),
    onSuccess: (response: { message?: string }) => {
      toast.success(response?.message ?? "Publisher added")
      setShowPassword(false)
      reset(defaultValues)
      onCreated()
      onOpenChange(false)
    },
    onError: (error: AxiosError<{ message?: string | string[] }>) => {
      const message = error.response?.data?.message
      toast.error(
        (Array.isArray(message) ? message[0] : message) ?? "Could not add publisher"
      )
    },
  })

  const handleOpenChange = (next: boolean) => {
    if (isPending) return
    if (!next) {
      reset(defaultValues)
      setShowPassword(false)
    }
    onOpenChange(next)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" showCloseButton={!isPending}>
        <DialogHeader>
          <DialogTitle>Add publisher</DialogTitle>
          <DialogDescription>
            Creates a verified, active publisher account. Set a password to share the login
            yourself, or leave it blank to email the contact a link to set their own. They can complete bank details and inventory from Settings.
          </DialogDescription>
        </DialogHeader>

        <form
          id="add-publisher-form"
          className="grid gap-4"
          onSubmit={handleSubmit((values) => mutate(values))}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="publisher-name">Contact name *</Label>
              <Input id="publisher-name" placeholder="Jane Doe" disabled={isPending} errorMessage={errors.name?.message} {...register("name")} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="publisher-email">Contact email *</Label>
              <Input id="publisher-email" type="email" placeholder="jane@publication.com" disabled={isPending} errorMessage={errors.email?.message} {...register("email")} />
            </div>
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="publisher-password">Password</Label>
              <div className="relative">
                <Input
                  id="publisher-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Leave blank to email an invite link"
                  className="pr-10"
                  disabled={isPending}
                  errorMessage={errors.password?.message}
                  {...register("password")}
                />
                <button
                  type="button"
                  className="absolute top-2 right-2.5 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                {settingPassword
                  ? "The publisher can sign in with this email and password right away. No email is sent."
                  : "No password: we'll email the contact a link to set one."}
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="publisher-publication">Publication name *</Label>
              <Input id="publisher-publication" placeholder="The Daily Read" disabled={isPending} errorMessage={errors.publication_name?.message} {...register("publication_name")} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="publisher-website">Website URL *</Label>
              <Input id="publisher-website" placeholder="https://example.com" disabled={isPending} errorMessage={errors.website_url?.message} {...register("website_url")} />
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="publisher-description">Description</Label>
            <Textarea id="publisher-description" rows={3} placeholder="What the publication covers and who reads it" disabled={isPending} {...register("description")} />
          </div>

          <Controller
            control={control}
            name="regions_covered"
            render={({ field }) => (
              <ToggleStringMultiSelect
                label="Regions covered"
                options={PUBLISHER_REGIONS}
                selected={field.value}
                onToggle={(value) => field.onChange(toggle(field.value, value))}
              />
            )}
          />

          <Controller
            control={control}
            name="content_categories"
            render={({ field }) => (
              <ToggleStringMultiSelect
                label="Content categories"
                options={PUBLISHER_CONTENT_CATEGORIES}
                selected={field.value}
                onToggle={(value) => field.onChange(toggle(field.value, value))}
              />
            )}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="grid gap-2">
              <Label htmlFor="publisher-sessions">Monthly sessions</Label>
              <Input id="publisher-sessions" type="number" min={0} disabled={isPending} errorMessage={errors.monthly_sessions?.message} {...register("monthly_sessions")} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="publisher-pageviews">Monthly page views</Label>
              <Input id="publisher-pageviews" type="number" min={0} disabled={isPending} errorMessage={errors.page_views?.message} {...register("page_views")} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="publisher-rss">RSS feed URL</Label>
              <Input id="publisher-rss" placeholder="https://example.com/feed" disabled={isPending} errorMessage={errors.rss_feed_url?.message} {...register("rss_feed_url")} />
            </div>
          </div>
        </form>

        <DialogFooter>
          <Button type="button" variant="outline" disabled={isPending} onClick={() => handleOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="add-publisher-form" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Adding…
              </>
            ) : (
              settingPassword ? "Add publisher" : "Add publisher & send invite"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
