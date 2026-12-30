import apiConfig from "@/lib/apiConfig"

/** Payload for POST /api/users/admin/publisher (admin only). */
export type AdminCreatePublisherRequest = {
  name: string
  email: string
  /** Optional; when set no invite email is sent. */
  password?: string
  publication_name: string
  website_url: string
  description?: string
  regions_covered?: string[]
  content_categories?: string[]
  monthly_sessions?: number
  page_views?: number
  rss_feed_url?: string
}

/** Payload for POST /api/users/admin/brand (admin only). */
export type AdminCreateBrandRequest = {
  name: string
  email: string
  /** Optional; when set no invite email is sent. */
  password?: string
  brand_name: string
  description?: string
  industry?: string
  headquarters_location?: string
  product_categories?: string[]
  target_market_geo?: string[]
  commerce_links?: string[]
  /** Makes the new brand a sub-brand of this brand profile. */
  parent_brand_id?: string
}

export async function createPublisherByAdmin(
  payload: AdminCreatePublisherRequest
) {
  const response = await apiConfig.post("/api/users/admin/publisher", payload)
  return response.data
}

export async function createBrandByAdmin(payload: AdminCreateBrandRequest) {
  const response = await apiConfig.post("/api/users/admin/brand", payload)
  return response.data
}

/** Drops blank optional strings so the API's validators only see real values. */
export function compactPayload<T extends Record<string, unknown>>(values: T): T {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => {
      if (value === undefined || value === null) return false
      if (typeof value === "string") return value.trim() !== ""
      if (typeof value === "number") return !Number.isNaN(value)
      return true
    })
  ) as T
}

/** A user as returned by GET /api/users/admin/:userId. */
export type AdminUserDetail = {
  id: string
  name: string | null
  email: string
  role: "ADMIN" | "PUBLISHER" | "BRAND"
  active: boolean
  admin_approved: boolean
  email_verified_at: string | null
  createdAt: string
  publisher_profile: {
    id: string
    publication_name: string | null
    website_url: string | null
  } | null
  brandProfiles: {
    id: string
    brand_name: string
    /** Set when this brand is a sub-brand. */
    parent_brand: { id: string; brand_name: string } | null
    sub_brands: { id: string; brand_name: string }[]
  } | null
}

/** Payload for PATCH /api/users/admin/:userId; only sent fields change. */
export type AdminUpdateUserRequest = {
  name?: string
  email?: string
  active?: boolean
  publication_name?: string
  website_url?: string
  brand_name?: string
  /** Brand only; `null` makes the brand top-level again. */
  parent_brand_id?: string | null
  /** Brand only; replaces the brand's sub-brands with exactly these brand profiles. */
  sub_brand_ids?: string[]
}

/** A brand profile with its place in the hierarchy (GET /api/users/admin/brands). */
export type AdminBrandOption = {
  id: string
  brand_name: string
  user_id: string
  parent_brand_id: string | null
  sub_brand_count: number
  user: { email: string; active: boolean; admin_approved: boolean }
}

export const adminBrandsQueryKey = ["admin_brands"] as const

export async function listBrandHierarchy() {
  const response = await apiConfig.get("/api/users/admin/brands")
  return (response.data?.data ?? []) as AdminBrandOption[]
}

/** Brands that may hold sub-brands: every brand that is not itself a sub-brand. */
export function parentBrandCandidates(brands: AdminBrandOption[], selfId?: string) {
  return brands.filter((brand) => brand.id !== selfId && !brand.parent_brand_id)
}

/**
 * Brands that may become sub-brands of `parentId`: top-level brands without sub-brands of their
 * own, plus those already under this parent.
 */
export function subBrandCandidates(brands: AdminBrandOption[], parentId: string) {
  return brands.filter(
    (brand) =>
      brand.id !== parentId &&
      brand.sub_brand_count === 0 &&
      (!brand.parent_brand_id || brand.parent_brand_id === parentId)
  )
}

export const adminUserQueryKey = (userId: string) => ["admin_user", userId]

export async function getUserForAdmin(userId: string) {
  const response = await apiConfig.get(`/api/users/admin/${userId}`)
  return response.data?.data as AdminUserDetail
}

export async function updateUserByAdmin(
  userId: string,
  payload: AdminUpdateUserRequest
) {
  const response = await apiConfig.patch(`/api/users/admin/${userId}`, payload)
  return response.data
}

export async function setUserPasswordByAdmin(userId: string, password: string) {
  const response = await apiConfig.put(`/api/users/admin/${userId}/password`, {
    password,
  })
  return response.data
}
