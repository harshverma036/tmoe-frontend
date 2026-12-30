import {
  BedDouble,
  CalendarDays,
  FileChartColumn,
  FileSpreadsheet,
  LayoutDashboard,
  LayoutGrid,
  Link2,
  Megaphone,
  Network,
  Newspaper,
  Plane,
  Settings,
  ShoppingBag,
  Store,
  Users,
  type LucideIcon,
} from "lucide-react"

/** Roles used for dashboard access control (aligned with auth / user cookie). */
export enum UserRole {
  ADMIN = "ADMIN",
  PUBLISHER = "PUBLISHER",
  BRAND = "BRAND",
}

export const ALL_USER_ROLES: UserRole[] = [
  UserRole.ADMIN,
  UserRole.PUBLISHER,
  UserRole.BRAND,
]

export interface DashboardNavItem {
  label: string
  href: string
  icon: LucideIcon
  allowed_roles: UserRole[]
  /** Shown only to accounts that list this link in `extra_nav_hrefs`. */
  account_only?: boolean
}

export const dashboardNavItems: DashboardNavItem[] = [
  {
    label: "Dashboard",
    href: "/insights",
    icon: LayoutDashboard,
    allowed_roles: ALL_USER_ROLES,
  },
  {
    label: "Users",
    href: "/users",
    icon: Users,
    allowed_roles: [UserRole.ADMIN],
  },
  {
    label: "Content Placement",
    href: "/content-placements",
    icon: LayoutGrid,
    allowed_roles: [UserRole.ADMIN],
  },
  {
    label: "Slots",
    href: "/content-slots",
    icon: CalendarDays,
    allowed_roles: [UserRole.PUBLISHER],
  },
  {
    label: "Marketplace",
    href: "/campaign/marketplace",
    icon: Store,
    allowed_roles: [UserRole.PUBLISHER],
  },
  {
    label: "Campaigns",
    href: "/campaign",
    icon: Megaphone,
    allowed_roles: [UserRole.ADMIN, UserRole.BRAND, UserRole.PUBLISHER],
  },
  {
    label: "Promote Links",
    href: "/promote-links",
    icon: Link2,
    allowed_roles: [UserRole.ADMIN, UserRole.PUBLISHER],
  },
  {
    label: "Reports",
    href: "/reports",
    icon: FileChartColumn,
    allowed_roles: [UserRole.ADMIN, UserRole.BRAND],
  },
  {
    label: "Agoda",
    href: "/agoda",
    icon: BedDouble,
    allowed_roles: [UserRole.ADMIN],
  },
  {
    label: "Grab Travel",
    href: "/grab-travel",
    icon: Plane,
    allowed_roles: [UserRole.ADMIN],
  },
  {
    label: "AON",
    href: "/aon",
    icon: Network,
    allowed_roles: [UserRole.ADMIN],
  },
  {
    label: "Rakuten",
    href: "/rakuten",
    icon: ShoppingBag,
    allowed_roles: [UserRole.ADMIN],
  },
  {
    label: "Report Sources",
    href: "/report-sources",
    icon: FileSpreadsheet,
    allowed_roles: [UserRole.ADMIN],
  },
  {
    label: "Publisher Report",
    href: "/publisher-report",
    icon: Newspaper,
    allowed_roles: [UserRole.BRAND],
    account_only: true,
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    allowed_roles: ALL_USER_ROLES,
  },
]

export function normalizeUserRole(
  role: string | null | undefined
): UserRole | null {
  if (role == null || role === "") return null
  const upper = role.toUpperCase()
  if (
    upper === UserRole.ADMIN ||
    upper === UserRole.PUBLISHER ||
    upper === UserRole.BRAND
  ) {
    return upper as UserRole
  }
  return null
}

/**
 * Per-account overrides, keyed by login email, lower-case.
 * - `performance_campaign_id`: the Dashboard shows that campaign's Agoda country cards (the
 *   same view as its publisher Performance tab).
 * - `nav_hrefs`: trims the sidebar to only these links.
 * - `hidden_nav_hrefs`: drops these links from the sidebar.
 * - `extra_nav_hrefs`: adds these `account_only` links to the sidebar.
 * - `publisher_report`: which brand's figures /publisher-report shows (Agoda's by default).
 * Hidden pages still open by URL, except the Dashboard (/insights): it is where sign-in and
 * the logo land, so when it is hidden it forwards to the account's first sidebar link.
 */
const GULF_NEWS_X_AGODA = "c5ac1a34-0014-4a8b-b59b-6c3d1f9ba9a4"

export const ACCOUNT_DASHBOARDS: Record<
  string,
  {
    nav_hrefs?: string[]
    hidden_nav_hrefs?: string[]
    extra_nav_hrefs?: string[]
    performance_campaign_id?: string
    publisher_report?: "agoda" | "grab-travel"
  }
> = {
  // Gulf News sees its Gulf News x Agoda UAE bookings cards, with a two-link sidebar.
  "gulfnews.publisher@marvelof.com": {
    nav_hrefs: ["/insights", "/campaign"],
    performance_campaign_id: GULF_NEWS_X_AGODA,
  },
  // Agoda sees the same UAE cards for Gulf News x Agoda; its sidebar adds the Publisher Report.
  "agoda@marvelof.com": {
    extra_nav_hrefs: ["/publisher-report"],
    performance_campaign_id: GULF_NEWS_X_AGODA,
  },
  // Grab Travel: its sidebar adds the Publisher Report, built from the Grab Tourist Excel
  // uploaded under the admin's Grab Travel page.
  "grab.travel@marvelofcontent.com": {
    extra_nav_hrefs: ["/publisher-report"],
    publisher_report: "grab-travel",
  },
  // Rakuten: everything its role normally sees except the Dashboard.
  "rakuten@marvelofcontent.com": {
    hidden_nav_hrefs: ["/insights"],
  },
}

export function getAccountDashboard(email: string | null | undefined) {
  if (!email) return null
  return ACCOUNT_DASHBOARDS[email.trim().toLowerCase()] ?? null
}

/** Sidebar entries visible for the given role (defaults to PUBLISHER if unknown). */
export function getDashboardNavItemsForRole(
  role: string | null | undefined,
  email?: string | null
): DashboardNavItem[] {
  const resolved = normalizeUserRole(role) ?? UserRole.PUBLISHER
  const account = getAccountDashboard(email)
  return dashboardNavItems.filter(
    (item) =>
      item.allowed_roles.includes(resolved) &&
      (!item.account_only || account?.extra_nav_hrefs?.includes(item.href)) &&
      (!account?.nav_hrefs || account.nav_hrefs.includes(item.href)) &&
      !account?.hidden_nav_hrefs?.includes(item.href)
  )
}

/**
 * Where an account whose sidebar has no Dashboard should land instead of /insights: its first
 * sidebar link. Null when the Dashboard is visible.
 */
export function getHiddenDashboardFallbackHref(
  role: string | null | undefined,
  email: string | null | undefined
): string | null {
  const items = getDashboardNavItemsForRole(role, email)
  if (items.some((item) => item.href === "/insights")) return null
  return items[0]?.href ?? null
}

export function dashboardNavMatchesPath(pathname: string, href: string) {
  if (pathname === href) return true
  if (href !== "/" && pathname.startsWith(`${href}/`)) return true
  return false
}

/** Longest matching nav href wins (e.g. /campaign/marketplace over /campaign). */
export function getActiveNavHref(
  pathname: string,
  navItems: DashboardNavItem[],
): string | null {
  const match = navItems
    .filter((item) => dashboardNavMatchesPath(pathname, item.href))
    .sort((a, b) => b.href.length - a.href.length)[0]
  return match?.href ?? null
}

/** Label for the top bar; prefers the longest matching nav prefix (nested routes). */
export function getDashboardPageTitle(
  pathname: string,
  userRole?: string | null
) {
  const items = getDashboardNavItemsForRole(userRole)
  const sorted = [...items].sort((a, b) => b.href.length - a.href.length)
  for (const item of sorted) {
    if (dashboardNavMatchesPath(pathname, item.href)) return item.label
  }
  return "Dashboard"
}
