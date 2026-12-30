"use client"

import { AgodaPublisherReportView } from "@/components/agoda/agoda-publisher-report"
import { GrabTravelPublisherReport } from "@/components/grab-travel/grab-travel-publisher-report"
import { PageHeader } from "@/components/layout/page-header"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { LoadingSkeleton } from "@/components/ui/loading-skeleton"
import { getAccountDashboard } from "@/lib/dashboard-nav"
import { useDashboardUserRole } from "@/lib/hooks/use-dashboard-user-role"

export default function PublisherReportPage() {
  const { email, isReady } = useDashboardUserRole()

  if (!isReady) return <LoadingSkeleton className="h-48 w-full" />
  const account = getAccountDashboard(email)
  if (!account?.extra_nav_hrefs?.includes("/publisher-report")) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Publisher Report</CardTitle>
          <CardDescription>
            The publisher report is not available for this account.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  if (account.publisher_report === "grab-travel") {
    return <GrabTravelPublisherReport />
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Publisher Report"
        description="Modelled estimates for each publisher, worked out from Agoda's unique visitors and shared by number of articles. The ratios are varied randomly each day within a set range; this is not measured traffic."
      />
      <AgodaPublisherReportView />
    </div>
  )
}
