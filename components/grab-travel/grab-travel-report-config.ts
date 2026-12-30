import type { PublisherReportConfig } from "@/components/agoda/agoda-publisher-report"
import {
  fetchGrabTravelPublisherReport,
  grabTravelQueryKeys,
} from "@/lib/api/grab-travel"

/**
 * The Agoda publisher report, fed with Grab's figures: installs from the uploaded Excel stand in
 * for Agoda's unique visitors, and its clicks are used as they are.
 */
export const GRAB_TRAVEL_REPORT_CONFIG: PublisherReportConfig = {
  queryKey: grabTravelQueryKeys.publisherReport,
  fetchReport: fetchGrabTravelPublisherReport,
  visitorsLabel: "Unique users (installs)",
  publisherNote:
    "Unique users and clicks come from the uploaded Grab report and are shared by number of articles; page views and unique users on publisher are modelled estimates that change daily.",
  emptyText:
    "The report appears once the Grab Tourist Excel has been uploaded and articles are published.",
}
