"use client"

import { useEffect, useState } from "react"
import Cookies from "js-cookie"

import { normalizeUserRole, type UserRole } from "@/lib/dashboard-nav"
import appConfig from "@/lib/appConfig"

/**
 * Reads `role` from the user-info cookie after mount (client-only).
 * Used to choose which settings sections and profile APIs apply.
 */
export function useDashboardUserRole(): {
  role: UserRole | null
  email: string | null
  isReady: boolean
} {
  const [state, setState] = useState<{
    role: UserRole | null
    email: string | null
    isReady: boolean
  }>({ role: null, email: null, isReady: false })

  useEffect(() => {
    const raw = Cookies.get(appConfig.cookies.userInfoKey)
    let role: UserRole | null = null
    let email: string | null = null
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { role?: string; email?: string }
        role = normalizeUserRole(parsed.role)
        email = typeof parsed.email === "string" ? parsed.email : null
      } catch {
        role = null
      }
    }
    setState({ role, email, isReady: true })
  }, [])

  return { role: state.role, email: state.email, isReady: state.isReady }
}
