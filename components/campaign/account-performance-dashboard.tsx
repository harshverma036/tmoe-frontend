"use client"

import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight } from "lucide-react"

import { PublisherPerformance } from "@/components/campaign/campaign-performance-panel"
import { PageHeader } from "@/components/layout/page-header"
import { ErrorCard } from "@/components/reports/sheet-report"
import { Button } from "@/components/ui/button"
import { LoadingSkeleton } from "@/components/ui/loading-skeleton"
import { apiMessage } from "@/lib/agoda-format"
import { campaignQueryKey, fetchCampaignById } from "@/lib/api/campaign"

/**
 * The Dashboard for an account in ACCOUNT_DASHBOARDS: its campaign's publisher Performance
 * view, the same one the campaign page's Performance tab shows.
 */
export function AccountPerformanceDashboard({ campaignId }: { campaignId: string }) {
  const query = useQuery({
    queryKey: campaignQueryKey(campaignId),
    queryFn: () => fetchCampaignById(campaignId),
  })
  const campaign = query.data

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard"
        description={campaign ? `${campaign.name} · Performance` : "Campaign performance"}
        actions={
          <Button asChild variant="outline" className="gap-2">
            <Link href={`/campaign/${campaignId}`}>
              Open campaign <ArrowRight className="size-4" />
            </Link>
          </Button>
        }
      />
      {query.isError && !campaign ? (
        <ErrorCard
          title="Could not load the campaign"
          message={apiMessage(query.error, "Check your connection and try again.")}
          onRetry={() => query.refetch()}
        />
      ) : !campaign ? (
        <LoadingSkeleton className="h-64 w-full" />
      ) : (
        <PublisherPerformance campaign={campaign} />
      )}
    </div>
  )
}
