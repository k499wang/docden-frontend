// app/dashboard/reports/page.tsx
import * as React from "react"
import Link from "next/link"
import { redirect } from "next/navigation"
import {
  FileText,
  Search,
  RefreshCcw,
  ArrowRight,
  Clipboard, // kept icon for visual parity (not used interactively)
  Check,     // kept icon for visual parity (not used interactively)
  Plus,
} from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

import { getSupabaseServerComponentClient } from "@/lib/serverSupabase"
import { listMyReports, type ReportSummaryDto, type ReportStatus } from "@/lib/api"

const STATUS_OPTIONS = [
  { label: "All", value: "all" },
  { label: "Draft", value: "draft" },
  { label: "Completed", value: "completed" },
  { label: "Reviewed", value: "reviewed" },
] as const

type SearchParams = {
  [key: string]: string | string[] | undefined
}

function getQP<T extends string>(sp: SearchParams, key: string): T | undefined {
  const v = sp[key]
  if (Array.isArray(v)) return (v[0] as T) ?? undefined
  return (v as T) ?? undefined
}

function buildQuery(sp: SearchParams, updates: Record<string, string | number | undefined>) {
  const url = new URL("http://dummy.local")
  // keep existing params
  for (const [k, v] of Object.entries(sp)) {
    if (v === undefined) continue
    if (Array.isArray(v)) {
      v.forEach((vv) => url.searchParams.append(k, vv))
    } else {
      url.searchParams.set(k, v)
    }
  }
  // apply updates
  for (const [k, v] of Object.entries(updates)) {
    if (v === undefined || v === null || v === "") {
      url.searchParams.delete(k)
    } else {
      url.searchParams.set(k, String(v))
    }
  }
  return url.search
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: SearchParams
}) {
  // ----- Server-side redirect if a report id is provided -----
  const qid = getQP<string>(searchParams, "report_id") || getQP<string>(searchParams, "rid") || getQP<string>(searchParams, "id")
  if (qid && qid.trim()) {
    redirect(`/dashboard/reports/${encodeURIComponent(qid.trim())}`)
  }

  // ----- Parse filters/pagination from query -----
  const qRaw = getQP<string>(searchParams, "q") ?? ""
  const q = qRaw.trim().toLowerCase()
  const statusParam = (getQP<string>(searchParams, "status") ?? "all").toLowerCase()
  const limitParam = Number(getQP<string>(searchParams, "limit") ?? "20")
  const offsetParam = Number(getQP<string>(searchParams, "offset") ?? "0")

  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 50) : 20
  const offset = Number.isFinite(offsetParam) ? Math.max(offsetParam, 0) : 0
  const status: ReportStatus | undefined =
    statusParam === "all" ? undefined : (statusParam as ReportStatus)

  // ----- Server fetch -----
  const supabase = await getSupabaseServerComponentClient()
  const { data, error } = await listMyReports(supabase, { status, limit, offset })

  const items = (data ?? []) as ReportSummaryDto[]
  // Simple server-side search filter (title/description/id). If your API supports search, you can move this into the query.
  const filtered = q
    ? items.filter((r) => {
        const t = (r.title ?? "").toLowerCase()
        const d = (r.description ?? "").toLowerCase()
        return t.includes(q) || d.includes(q) || r.report_id.toLowerCase().includes(q)
      })
    : items

  const hasNext = items.length === limit // crude next flag based on server page size

  // ----- UI -----
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-gray-900">Reports</h1>
            <p className="mt-2 text-gray-600">
              Browse reports you generated from task audio. Titles & descriptions are stored in encrypted S3.
            </p>
          </div>
          <div className="flex gap-2">
            <Button asChild variant="secondary">
              <Link href="/dashboard/tasks">
                <Plus className="mr-2 h-4 w-4" /> New report
              </Link>
            </Button>
            {/* "Refresh" as a simple link to this page (server will refetch) */}
            <Button asChild variant="outline">
              <Link href={`/dashboard/reports${buildQuery(searchParams, { ts: Date.now() })}`}>
                <RefreshCcw className="mr-2 h-4 w-4" /> Refresh
              </Link>
            </Button>
          </div>
        </div>

        {/* Toolbar: Search (GET form) + Status (link tabs) */}
        <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {/* Search */}
          <form className="col-span-2 flex items-center gap-2 rounded-xl border bg-white px-3 py-2 shadow-sm" action="/dashboard/reports" method="get">
            {/* Keep other params when searching */}
            {statusParam ? <input type="hidden" name="status" value={statusParam} /> : null}
            {limit ? <input type="hidden" name="limit" value={String(limit)} /> : null}
            <Search className="h-4 w-4 text-gray-500" />
            <Input
              name="q"
              defaultValue={qRaw}
              placeholder="Search by title, description, or report ID…"
              className="border-0 shadow-none focus-visible:ring-0"
            />
            <Button type="submit" variant="ghost" size="sm">Search</Button>
          </form>

          {/* Status as link-based segmented control (no client JS needed) */}
        </div>

        {/* Error */}
        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertTitle>Failed to load</AlertTitle>
            <AlertDescription>{error.message ?? "Unknown error"}</AlertDescription>
          </Alert>
        )}

        {/* Content */}
        {!error && (
          <>
            {filtered.length === 0 ? (
              <EmptyState />
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                {filtered.map((r) => (
                  <ReportCard key={r.report_id} r={r} />
                ))}
              </div>
            )}

            {/* Pagination */}
            <div className="mt-8 flex items-center justify-between">
              <div className="text-xs text-gray-500">
                Page offset: {offset} • Page size: {limit}
              </div>
              <div className="flex gap-2">
                <Button
                  asChild
                  variant="outline"
                  disabled={offset === 0}
                >
                  <Link
                    aria-disabled={offset === 0}
                    href={`/dashboard/reports${buildQuery(searchParams, { offset: Math.max(offset - limit, 0) })}`}
                    tabIndex={offset === 0 ? -1 : undefined}
                  >
                    Prev
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  disabled={!hasNext}
                >
                  <Link
                    aria-disabled={!hasNext}
                    href={`/dashboard/reports${buildQuery(searchParams, { offset: offset + limit })}`}
                    tabIndex={!hasNext ? -1 : undefined}
                  >
                    Next
                  </Link>
                </Button>

                {/* Page size via native <select> in a GET form (no client JS) */}
                <form action="/dashboard/reports" method="get" className="flex items-center gap-2">
                  {/* preserve q/status/offset reset */}
                  {qRaw ? <input type="hidden" name="q" value={qRaw} /> : null}
                  {statusParam ? <input type="hidden" name="status" value={statusParam} /> : null}
                  <select
                    name="limit"
                    defaultValue={String(limit)}
                    className="h-9 rounded-md border border-gray-300 bg-white px-2 text-sm"
                  >
                    {[10, 20, 30, 40, 50].map((n) => (
                      <option key={n} value={n}>{n} / page</option>
                    ))}
                  </select>
                  <input type="hidden" name="offset" value="0" />
                  <Button type="submit" variant="outline">Apply</Button>
                </form>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function ReportCard({ r }: { r: ReportSummaryDto }) {
  const shortId = r.report_id.slice(0, 8)

  const statusClass: Record<string, string> = {
    draft: "bg-gray-100 text-gray-700 border-gray-200",
    completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
    reviewed: "bg-indigo-50 text-indigo-700 border-indigo-200",
  }
  const statusLabel: Record<string, string> = {
    draft: "Draft",
    completed: "Completed",
    reviewed: "Reviewed",
  }

  return (
    <Card className="border-0 shadow-sm hover:shadow-md transition-shadow rounded-2xl">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-blue-50 p-2">
              <FileText className="h-5 w-5 text-blue-600" />
            </div>
            <CardTitle className="text-base leading-tight">
              {r.title || `Report ${shortId}`}
            </CardTitle>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="font-mono text-[10px]">
              {shortId}
            </Badge>
            {r.status && (
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                  statusClass[r.status] ?? "bg-gray-100 text-gray-700 border-gray-200"
                }`}
              >
                {statusLabel[r.status] ?? r.status}
              </span>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="line-clamp-3 text-sm text-gray-600 min-h-[3.75rem]">
          {r.description || "No description."}
        </p>

        {/* Pending status bar when draft */}
        {r.status === "draft" && (
          <div className="space-y-1.5">
            <div className="h-1.5 w-full overflow-hidden rounded bg-gray-200">
              <div className="h-full w-1/2 animate-pulse bg-gradient-to-r from-gray-300 via-gray-400 to-gray-300" />
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
              <RefreshCcw className="h-3 w-3 animate-spin" />
              Processing… this report is still generating.
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <Button asChild size="sm" className="rounded-xl">
            <Link href={`/dashboard/reports/${r.report_id}`}>
              Open <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>

          {/* Copy is client-only; in a pure server page we omit it.
             If you want a copy button, we can add a tiny client child component. */}
        </div>
      </CardContent>
    </Card>
  )
}

function EmptyState() {
  return (
    <Card className="border-0 shadow-sm bg-white">
      <CardContent className="flex flex-col items-center justify-center py-16 text-center">
        <div className="rounded-full bg-blue-50 p-4 mb-4">
          <FileText className="h-8 w-8 text-blue-600" />
        </div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">No reports yet</h3>
        <p className="text-gray-600 mb-6 max-w-sm">
          Generate a report from your task uploads and they’ll appear here.
        </p>
        <Button asChild>
          <Link href="/dashboard/tasks">
            <Plus className="mr-2 h-4 w-4" /> Create from Task
          </Link>
        </Button>
      </CardContent>
    </Card>
  )
}
