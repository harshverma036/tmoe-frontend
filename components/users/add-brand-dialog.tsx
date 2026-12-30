"use client"

import { yupResolver } from "@hookform/resolvers/yup"
import { useMutation, useQuery } from "@tanstack/react-query"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  adminBrandsQueryKey,
  compactPayload,
  createBrandByAdmin,
  listBrandHierarchy,
  parentBrandCandidates,
} from "@/lib/api/admin-users"
import {
  BRAND_PRODUCT_CATEGORY_OPTIONS,
  BRAND_TARGET_MARKET_OPTIONS,
} from "@/lib/constants/brand-profile-options"

/** One commerce link per line; blank lines are ignored. */
function splitLinks(value?: string) {
  return (value ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

const urlCheck = yup.string().url()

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
  brand_name: yup.string().trim().required("Brand name is required"),
  /** "none" or the parent brand profile id. */
  parent_brand_id: yup.string().default("none"),
  industry: yup.string().trim().optional(),
  headquarters_location: yup.string().trim().optional(),
  description: yup.string().trim().optional(),
  product_categories: yup.array(yup.string().required()).default([]),
  target_market_geo: yup.array(yup.string().required()).default([]),
  commerce_links: yup
    .string()
    .optional()
    .test(
      "urls",
      "Each line must be a full URL, e.g. https://shop.example.com",
      (value) => splitLinks(value).every((link) => urlCheck.isValidSync(link))
    ),
})

type FormValues = yup.InferType<typeof schema>

const defaultValues = {
  name: "",
  email: "",
  password: "",
  brand_name: "",
  parent_brand_id: "none",
  industry: "",
  headquarters_location: "",
  description: "",
  product_categories: [],
  target_market_geo: [],
  commerce_links: "",
}

type AddBrandDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: () => void
}

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}

export function AddBrandDialog({ open, onOpenChange, onCreated }: AddBrandDialogProps) {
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

  const { data: brands = [] } = useQuery({
    queryKey: adminBrandsQueryKey,
    queryFn: listBrandHierarchy,
    enabled: open,
  })
  const parentOptions = parentBrandCandidates(brands)

  const { mutate, isPending } = useMutation({
    mutationFn: ({ parent_brand_id, ...values }: FormValues) =>
      createBrandByAdmin(
        compactPayload({
          ...values,
          commerce_links: splitLinks(values.commerce_links),
          parent_brand_id: parent_brand_id === "none" ? undefined : parent_brand_id,
        })
      ),
    onSuccess: (response: { message?: string }) => {
      toast.success(response?.message ?? "Brand added")
      setShowPassword(false)
      reset(defaultValues)
      onCreated()
      onOpenChange(false)
    },
    onError: (error: AxiosError<{ message?: string | string[] }>) => {
      const message = error.response?.data?.message
      toast.error(
        (Array.isArray(message) ? message[0] : message) ?? "Could not add brand"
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
          <DialogTitle>Add brand</DialogTitle>
          <DialogDescription>
            Creates a verified, active brand account. Set a password to share the login
            yourself, or leave it blank to email the contact a link to set their own. They can edit the profile later from Settings.
          </DialogDescription>
        </DialogHeader>

        <form
          id="add-brand-form"
          className="grid gap-4"
          onSubmit={handleSubmit((values) => mutate(values))}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="brand-contact-name">Contact name *</Label>
              <Input id="brand-contact-name" placeholder="John Smith" disabled={isPending} errorMessage={errors.name?.message} {...register("name")} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="brand-email">Contact email *</Label>
              <Input id="brand-email" type="email" placeholder="john@brand.com" disabled={isPending} errorMessage={errors.email?.message} {...register("email")} />
            </div>
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="brand-password">Password</Label>
              <div className="relative">
                <Input
                  id="brand-password"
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
                  ? "The brand can sign in with this email and password right away. No email is sent."
                  : "No password: we'll email the contact a link to set one."}
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="brand-name">Brand name *</Label>
              <Input id="brand-name" placeholder="Acme" disabled={isPending} errorMessage={errors.brand_name?.message} {...register("brand_name")} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="brand-industry">Industry</Label>
              <Input id="brand-industry" placeholder="Consumer electronics" disabled={isPending} {...register("industry")} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="brand-hq">Headquarters location</Label>
              <Input id="brand-hq" placeholder="Mumbai, India" disabled={isPending} {...register("headquarters_location")} />
            </div>
            <Controller
              control={control}
              name="parent_brand_id"
              render={({ field }) => (
                <div className="grid gap-2">
                  <Label htmlFor="brand-parent-new">Parent brand</Label>
                  <Select value={field.value} onValueChange={field.onChange} disabled={isPending}>
                    <SelectTrigger id="brand-parent-new" className="w-full">
                      <SelectValue placeholder="None (top-level brand)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None (top-level brand)</SelectItem>
                      {parentOptions.map((brand) => (
                        <SelectItem key={brand.id} value={brand.id}>
                          {brand.brand_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Pick one to make this a sub-brand. The parent sees its campaigns and reports.
                  </p>
                </div>
              )}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="brand-description">Description</Label>
            <Textarea id="brand-description" rows={3} placeholder="What the brand sells and who it sells to" disabled={isPending} {...register("description")} />
          </div>

          <Controller
            control={control}
            name="product_categories"
            render={({ field }) => (
              <ToggleStringMultiSelect
                label="Product categories"
                options={BRAND_PRODUCT_CATEGORY_OPTIONS}
                selected={field.value}
                onToggle={(value) => field.onChange(toggle(field.value, value))}
              />
            )}
          />

          <Controller
            control={control}
            name="target_market_geo"
            render={({ field }) => (
              <ToggleStringMultiSelect
                label="Target markets"
                options={BRAND_TARGET_MARKET_OPTIONS}
                selected={field.value}
                onToggle={(value) => field.onChange(toggle(field.value, value))}
              />
            )}
          />

          <div className="grid gap-2">
            <Label htmlFor="brand-links">Commerce links</Label>
            <Textarea
              id="brand-links"
              rows={3}
              placeholder={"https://shop.example.com\nhttps://amazon.in/stores/example"}
              disabled={isPending}
              errorMessage={errors.commerce_links?.message}
              {...register("commerce_links")}
            />
            <p className="text-xs text-muted-foreground">One URL per line.</p>
          </div>
        </form>

        <DialogFooter>
          <Button type="button" variant="outline" disabled={isPending} onClick={() => handleOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="add-brand-form" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Adding…
              </>
            ) : (
              settingPassword ? "Add brand" : "Add brand & send invite"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
