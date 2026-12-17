"use client"

import { yupResolver } from "@hookform/resolvers/yup"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AxiosError } from "axios"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { useState } from "react"
import { Controller, useForm } from "react-hook-form"
import toast from "react-hot-toast"
import * as yup from "yup"

import { BrandHierarchyForm } from "@/components/users/brand-hierarchy-form"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import {
  adminUserQueryKey,
  type AdminUpdateUserRequest,
  type AdminUserDetail,
  getUserForAdmin,
  setUserPasswordByAdmin,
  updateUserByAdmin,
} from "@/lib/api/admin-users"

type ApiError = AxiosError<{ message?: string | string[] }>

function errorMessage(error: ApiError, fallback: string) {
  const message = error.response?.data?.message
  return (Array.isArray(message) ? message[0] : message) ?? fallback
}

type EditUserDialogProps = {
  /** The user to edit; the dialog is open while this is set. */
  userId: string | null
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

export function EditUserDialog({ userId, onOpenChange, onSaved }: EditUserDialogProps) {
  const { data: user, isLoading, isError } = useQuery({
    queryKey: adminUserQueryKey(userId ?? ""),
    queryFn: () => getUserForAdmin(userId as string),
    enabled: Boolean(userId),
  })

  return (
    <Dialog open={Boolean(userId)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit user</DialogTitle>
          <DialogDescription>
            {user ? user.email : "Update account details or set a new password."}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading user…
          </div>
        ) : isError || !user ? (
          <p className="py-6 text-sm text-destructive">Could not load this user.</p>
        ) : (
          // Keyed so the forms start from this user's saved values.
          <div key={user.id} className="grid gap-6">
            <UserDetailsForm user={user} onSaved={onSaved} />
            {user.role === "BRAND" ? (
              <>
                <Separator />
                <BrandHierarchyForm user={user} onSaved={onSaved} />
              </>
            ) : null}
            <Separator />
            <SetPasswordForm userId={user.id} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

const detailsSchema = yup.object({
  name: yup.string().trim().min(2, "Enter at least 2 characters").required("Name is required"),
  email: yup.string().trim().email("Enter a valid email").required("Email is required"),
  active: yup.boolean().required(),
  publication_name: yup.string().trim().optional(),
  website_url: yup.string().trim().url("Enter a full URL, e.g. https://example.com").optional(),
  brand_name: yup.string().trim().optional(),
})

type DetailsValues = yup.InferType<typeof detailsSchema>

function UserDetailsForm({ user, onSaved }: { user: AdminUserDetail; onSaved: () => void }) {
  const queryClient = useQueryClient()
  const isPublisher = user.role === "PUBLISHER"
  const isBrand = user.role === "BRAND"

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm({
    defaultValues: {
      name: user.name ?? "",
      email: user.email,
      active: user.active,
      publication_name: user.publisher_profile?.publication_name ?? "",
      website_url: user.publisher_profile?.website_url ?? "",
      brand_name: user.brandProfiles?.brand_name ?? "",
    },
    resolver: yupResolver(detailsSchema),
    mode: "onTouched",
  })

  const { mutate, isPending } = useMutation({
    mutationFn: (values: DetailsValues) => {
      const payload: AdminUpdateUserRequest = {
        name: values.name,
        email: values.email,
        active: values.active,
      }
      if (isPublisher) {
        if (values.publication_name) payload.publication_name = values.publication_name
        if (values.website_url) payload.website_url = values.website_url
      }
      if (isBrand && values.brand_name) payload.brand_name = values.brand_name
      return updateUserByAdmin(user.id, payload)
    },
    onSuccess: (_response, values) => {
      toast.success("User updated")
      reset(values)
      queryClient.invalidateQueries({ queryKey: adminUserQueryKey(user.id) })
      onSaved()
    },
    onError: (error: ApiError) => toast.error(errorMessage(error, "Could not update user")),
  })

  return (
    <form className="grid gap-4" onSubmit={handleSubmit((values) => mutate(values))}>
      <h3 className="text-sm font-semibold">Account details</h3>

      <div className="grid gap-2">
        <Label htmlFor="edit-user-name">Name</Label>
        <Input id="edit-user-name" disabled={isPending} errorMessage={errors.name?.message} {...register("name")} />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="edit-user-email">Email</Label>
        <Input id="edit-user-email" type="email" disabled={isPending} errorMessage={errors.email?.message} {...register("email")} />
      </div>

      {isPublisher ? (
        <>
          <div className="grid gap-2">
            <Label htmlFor="edit-user-publication">Publication name</Label>
            <Input id="edit-user-publication" disabled={isPending} {...register("publication_name")} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="edit-user-website">Website URL</Label>
            <Input id="edit-user-website" placeholder="https://example.com" disabled={isPending} errorMessage={errors.website_url?.message} {...register("website_url")} />
          </div>
        </>
      ) : null}

      {isBrand ? (
        <div className="grid gap-2">
          <Label htmlFor="edit-user-brand">Brand name</Label>
          <Input id="edit-user-brand" disabled={isPending} {...register("brand_name")} />
        </div>
      ) : null}

      <Controller
        control={control}
        name="active"
        render={({ field }) => (
          <div className="flex items-start gap-3">
            <Checkbox
              id="edit-user-active"
              checked={field.value}
              disabled={isPending}
              onCheckedChange={(checked) => field.onChange(checked === true)}
            />
            <div className="grid gap-0.5">
              <Label htmlFor="edit-user-active">Active</Label>
              <p className="text-xs text-muted-foreground">
                Inactive users are kept out of the dashboard until reactivated.
              </p>
            </div>
          </div>
        )}
      />

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending || !isDirty}>
          {isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Saving…
            </>
          ) : (
            "Save changes"
          )}
        </Button>
      </div>
    </form>
  )
}

const passwordSchema = yup.object({
  password: yup
    .string()
    .min(8, "Password must be at least 8 characters")
    .required("Enter a new password"),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref("password")], "Passwords must match")
    .required("Confirm the new password"),
})

type PasswordValues = yup.InferType<typeof passwordSchema>

function SetPasswordForm({ userId }: { userId: string }) {
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: { password: "", confirmPassword: "" },
    resolver: yupResolver(passwordSchema),
    mode: "onTouched",
  })

  const { mutate, isPending } = useMutation({
    mutationFn: (values: PasswordValues) => setUserPasswordByAdmin(userId, values.password),
    onSuccess: () => {
      toast.success("Password updated. The user can sign in with it now.")
      reset()
      setShowPassword(false)
    },
    onError: (error: ApiError) => toast.error(errorMessage(error, "Could not set password")),
  })

  const inputType = showPassword ? "text" : "password"

  return (
    <form className="grid gap-4" onSubmit={handleSubmit((values) => mutate(values))}>
      <div className="grid gap-1">
        <h3 className="text-sm font-semibold">Set new password</h3>
        <p className="text-xs text-muted-foreground">
          Replaces the user&apos;s current password and cancels any pending invite link.
        </p>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="edit-user-password">New password</Label>
        <div className="relative">
          <Input
            id="edit-user-password"
            type={inputType}
            autoComplete="new-password"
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
      </div>

      <div className="grid gap-2">
        <Label htmlFor="edit-user-confirm-password">Confirm password</Label>
        <Input
          id="edit-user-confirm-password"
          type={inputType}
          autoComplete="new-password"
          disabled={isPending}
          errorMessage={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />
      </div>

      <div className="flex justify-end">
        <Button type="submit" variant="outline" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Updating…
            </>
          ) : (
            "Set password"
          )}
        </Button>
      </div>
    </form>
  )
}
