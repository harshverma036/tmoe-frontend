"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import { FilterTabs } from "@/components/common/FilterTabs"
import { MetricCard } from "@/components/common/MetricCard"
import { TablePagination } from "@/components/common/TablePagination"
import { ErrorCard } from "@/components/reports/sheet-report"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { LoadingSkeleton } from "@/components/ui/loading-skeleton"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { apiMessage, formatInt } from "@/lib/agoda-format"
import {
  agodaQueryKeys,
  fetchAgodaPublisherReport,
  type AgodaPublisherReport,
  type AgodaPublisherTraffic,
} from "@/lib/api/agoda"

const METRICS: { key: keyof AgodaPublisherTraffic; label: string }[] = [
  { key: "unique_visitors", label: "Unique visitors to Agoda" },
  { key: "clicks", label: "Clicks" },
  { key: "page_views", label: "Page views" },
  { key: "publisher_unique_users", label: "Unique users on publisher" },
]

type ReportTab = "publisher" | "article"

const TABS: { value: ReportTab; label: string }[] = [
  { value: "publisher", label: "By publisher" },
  { value: "article", label: "By article" },
]

const ALL = "ALL"
const PAGE_SIZE = 25

function MetricHeads() {
  return METRICS.map(({ key, label }) => (
    <TableHead key={key} className="text-right">
      {label}
    </TableHead>
  ))
}

function MetricCells({ traffic }: { traffic: AgodaPublisherTraffic }) {
  return METRICS.map(({ key }) => (
    <TableCell key={key} className="text-right tabular-nums">
      {formatInt(traffic[key])}
    </TableCell>
  ))
}

function ByPublisher({ report }: { report: AgodaPublisherReport }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>By publisher</CardTitle>
        <CardDescription>
          {formatInt(report.publishers.length)} publishers,{" "}
          {formatInt(report.totals.articles)} articles. All traffic figures are
          modelled estimates and change daily.
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Publisher</TableHead>
              <TableHead className="text-right">Articles</TableHead>
              <MetricHeads />
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.publishers.map((publisher) => (
              <TableRow key={publisher.publisher_id}>
                <TableCell className="font-medium text-foreground">
                  {publisher.publisher_name}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatInt(publisher.articles)}
                </TableCell>
                <MetricCells traffic={publisher} />
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell className="font-medium">All publishers</TableCell>
              <TableCell className="text-right tabular-nums">
                {formatInt(report.totals.articles)}
              </TableCell>
              <MetricCells traffic={report.totals} />
            </TableRow>
          </TableFooter>
        </Table>
      </CardContent>
    </Card>
  )
}

function ByArticle({ report }: { report: AgodaPublisherReport }) {
  const [publisherId, setPublisherId] = useState(ALL)
  const [page, setPage] = useState(1)

  const publisher = report.publishers.find(
    (p) => p.publisher_id === publisherId
  )
  const articles = publisher
    ? report.articles.filter((a) => a.publisher_id === publisher.publisher_id)
    : report.articles
  const start = (page - 1) * PAGE_SIZE
  const shown = articles.slice(start, start + PAGE_SIZE)
  const end = start + shown.length

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <CardTitle>By article</CardTitle>
          <CardDescription className="max-w-2xl">
            Traffic per article is not measured. Each publisher&apos;s estimate
            is split so that 20% of its articles get 80% of the traffic. Those
            articles are picked at random and change daily, so this does not
            show which articles performed best.
          </CardDescription>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="article-publisher">Publisher</Label>
          <Select
            value={publisherId}
            onValueChange={(value) => {
              setPublisherId(value)
              setPage(1)
            }}
          >
            <SelectTrigger id="article-publisher" className="h-9 w-[240px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value={ALL}>All publishers</SelectItem>
              {report.publishers.map((p) => (
                <SelectItem key={p.publisher_id} value={p.publisher_id}>
                  {p.publisher_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Article</TableHead>
                <TableHead>Publisher</TableHead>
                <MetricHeads />
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((article) => (
                <TableRow key={article.url}>
                  <TableCell className="max-w-sm">
                    <a
                      href={article.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={article.title}
                      className="block truncate font-medium text-foreground hover:underline"
                    >
                      {article.title}
                    </a>
                  </TableCell>
                  <TableCell>{article.publisher_name}</TableCell>
                  <MetricCells traffic={article} />
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell className="font-medium">
                  All {formatInt(articles.length)} articles
                </TableCell>
                <TableCell>
                  {publisher?.publisher_name ?? "All publishers"}
                </TableCell>
                <MetricCells traffic={publisher ?? report.totals} />
              </TableRow>
            </TableFooter>
          </Table>
        </div>
        <TablePagination
          showingFrom={articles.length === 0 ? 0 : start + 1}
          showingTo={end}
          total={articles.length}
          onPrevious={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => p + 1)}
          hasPrevious={page > 1}
          hasNext={end < articles.length}
        />
      </CardContent>
    </Card>
  )
}

/** The Agoda account's estimated traffic: totals, then a tab by publisher and one by article. */
export function AgodaPublisherReportView() {
  const [tab, setTab] = useState<ReportTab>("publisher")
  const reportQuery = useQuery({
    queryKey: agodaQueryKeys.publisherReport,
    queryFn: fetchAgodaPublisherReport,
    staleTime: 0,
  })

  if (reportQuery.isLoading) return <LoadingSkeleton className="h-96 w-full" />
  if (reportQuery.isError) {
    return (
      <ErrorCard
        title="Could not load the publisher report"
        message={apiMessage(reportQuery.error, "Please try again.")}
        onRetry={() => reportQuery.refetch()}
      />
    )
  }

  const report = reportQuery.data
  if (!report || report.publishers.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No report yet</CardTitle>
          <CardDescription>
            The report appears once unique visitors and published articles are
            available.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {METRICS.map(({ key, label }) => (
          <MetricCard
            key={key}
            label={label}
            value={formatInt(report.totals[key])}
          />
        ))}
      </div>

      <FilterTabs tabs={TABS} value={tab} onChange={setTab} label="Report" />

      {tab === "publisher" ? (
        <ByPublisher report={report} />
      ) : (
        <ByArticle report={report} />
      )}
    </div>
  )
}
