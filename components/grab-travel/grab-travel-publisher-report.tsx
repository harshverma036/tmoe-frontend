"use client"

import { useQuery } from "@tanstack/react-query"

import { AgodaPublisherReportView } from "@/components/agoda/agoda-publisher-report"
import { GRAB_TRAVEL_REPORT_CONFIG } from "@/components/grab-travel/grab-travel-report-config"
import { PageHeader } from "@/components/layout/page-header"
import { formatDate } from "@/lib/agoda-format"
import {
  fetchGrabTravelPublisherReport,
  grabTravelQueryKeys,
} from "@/lib/api/grab-travel"

/** Grab Travel's copy of the report, with the upload it was built from under the title. */
export function GrabTravelPublisherReport() {
  // Same key as the report view, so this reads the same request.
  const reportQuery = useQuery({
    queryKey: grabTravelQueryKeys.publisherReport,
    queryFn: fetchGrabTravelPublisherReport,
    staleTime: 0,
  })
  const source = reportQuery.data?.source

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Publisher Report"
        description={`Unique users (installs) and clicks from Grab's AppsFlyer report, shared between publishers by number of articles; page views and unique users on publisher are modelled from them with ratios that vary each day within a set range.${source ? ` Figures from ${source.file_name}, uploaded ${formatDate(source.imported_at.slice(0, 10))}.` : ""}`}
      />
      <AgodaPublisherReportView config={GRAB_TRAVEL_REPORT_CONFIG} />
    </div>
  )
}

