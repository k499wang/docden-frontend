

import * as React from "react"
import Link from "next/link"
import { ClipboardList, FileText, CheckCircle2, Loader2 } from "lucide-react"

import { getSupabaseServerComponentClient } from "@/lib/serverSupabase"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"


// ---- Client chart islands (kept tiny on purpose)
import ReportsBarChartClient from "@/components/reports-bar-chart.client"
import TasksLineChartClient from "@/components/tasks-line-chart.client"

// ---- Types (same as your client file)
type TaskAssignmentRow = { task_id: string }
type TaskRow = { id: string; created_at: string }
type ReportRow = { id: string; status: "draft" | "completed" | "reviewed"; created_at: string }
type SeriesPoint = { day: string; count: number }

// ---- Date helpers (run on server)
function startOfDay(d: Date) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}
function addDays(d: Date, n: number) {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}
function iso(d: Date) {
  return d.toISOString()
}
function label(d: Date) {
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" })
}
function bucketByDay<T extends Record<string, any>>(rows: T[], field: keyof T, days = 14): SeriesPoint[] {
  const today = startOfDay(new Date())
  const from = startOfDay(addDays(today, -(days - 1)))
  const map = new Map<string, number>()
  for (let i = 0; i < days; i++) {
    const k = label(addDays(from, i))
    map.set(k, 0)
  }
  for (const r of rows) {
    const dt = startOfDay(new Date(r[field] as string))
    const k = label(dt)
    if (map.has(k)) map.set(k, (map.get(k) || 0) + 1)
  }
  return Array.from(map.entries()).map(([day, count]) => ({ day, count }))
}

// ---- Presentational (pure)
function StatCard({
  title,
  value,
  subtitle,
  icon,
  className,
}: {
  title: string
  value: string | number
  subtitle?: string
  icon?: React.ReactNode
  className?: string
}) {
  return (
    <Card className={cn("shadow-sm", className)}>
      <CardHeader className="flex items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-semibold">{value}</div>
        {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
      </CardContent>
    </Card>
  )
}

export default async function DashboardPage() {
  const supabase = await getSupabaseServerComponentClient()

  // Current user (server-side)
  const { data: userData, error: userErr } = await supabase.auth.getUser()
  const user = userData?.user
  if (userErr || !user) {
    // Minimal server error UI (you can route to /login if you prefer)
    return (
      <div className="mx-auto max-w-3xl p-6">
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">
          <div className="font-medium mb-1">Not signed in</div>
          <div className="text-destructive">{userErr?.message ?? "Please sign in to view the dashboard."}</div>
          <div className="mt-3">
            <Button asChild variant="outline">
              <Link href="/login">Go to Login</Link>
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const userId = user.id
  const today = startOfDay(new Date())
  const from = addDays(today, -13)

  // 1) Assigned task IDs for user
  const taRes = await supabase
    .from("task_assignment")
    .select("task_id")
    .eq("user_id", userId)

  const assignedTaskIds = taRes.error ? [] : Array.from(new Set((taRes.data || []).map((r: TaskAssignmentRow) => r.task_id)))
  const assignedTasksCount = assignedTaskIds.length

  // 2) My reports (count via head + slice for window)
  const [myReportsHead, myReportsSliceRes] = await Promise.all([
    supabase.from("reports").select("id", { count: "exact", head: true }).eq("user_id", userId),
    supabase
      .from("reports")
      .select("id, status, created_at")
      .eq("user_id", userId)
      .gte("created_at", iso(from))
      .order("created_at", { ascending: false }),
  ])

  const myReports = myReportsSliceRes.error ? [] : ((myReportsSliceRes.data || []) as ReportRow[])
  const myReportsCount = myReportsHead.error ? myReports.length : (myReportsHead.count ?? myReports.length)

  const completed = myReports.filter((r) => r.status === "completed").length
  const reviewed = myReports.filter((r) => r.status === "reviewed").length
  const totalOverall = myReportsHead.error ? myReports.length : (myReportsHead.count ?? myReports.length)
  const doneOverall = completed + reviewed // approximate signal based on window data
  const myCompletionRate = totalOverall > 0 ? Math.round((doneOverall / totalOverall) * 100) : 0

  const myReportsSeries = bucketByDay(myReports, "created_at", 14)

  // 3) Tasks created within window (only for assigned tasks)
  let myTasksSeries: SeriesPoint[] = []
  if (assignedTaskIds.length > 0) {
    const tasksRes = await supabase
      .from("tasks")
      .select("id, created_at")
      .in("id", assignedTaskIds)
      .gte("created_at", iso(from))
    const tasks = tasksRes.error ? [] : ((tasksRes.data || []) as TaskRow[])
    myTasksSeries = bucketByDay(tasks, "created_at", 14)
  } else {
    myTasksSeries = bucketByDay([], "created_at", 14)
  }

  // -------- Render (server) --------
  return (
    <div className="mx-auto max-w-7xl p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">My Dashboard</h1>
          <p className="text-sm text-muted-foreground">Only items you’re assigned to (tasks & your reports)</p>
        </div>
        <div className="flex items-center gap-2">
          {/* No loading state needed now; page renders when data is ready.
             If you want a shimmer during client-side transitions, add loading.tsx. */}
          <Badge variant="secondary">You</Badge>
          <Button asChild variant="outline">
            {/* Simple refresh: navigate to same page; server will refetch */}
            <Link href={`/dashboard?ts=${Date.now()}`}>Refresh</Link>
          </Button>
        </div>
      </div>

      {/* Error banner if any query failed (optional; here we show soft signals inline) */}
      {(taRes.error || myReportsHead.error || myReportsSliceRes.error) && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">
          <div className="font-medium mb-1">Some data could not be loaded</div>
          <div className="text-destructive">
            {taRes.error?.message || myReportsHead.error?.message || myReportsSliceRes.error?.message}
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Assigned Tasks"
          value={assignedTasksCount}
          subtitle="Tasks you’re assigned to"
          icon={<ClipboardList className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard
          title="My Reports"
          value={myReportsCount}
          subtitle="Reports authored by you"
          icon={<FileText className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard
          title="Completion Rate"
          value={`${myCompletionRate}%`}
          subtitle="Completed + reviewed (approx.)"
          icon={<CheckCircle2 className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard title="Last Updated" value={new Date().toLocaleTimeString()} subtitle="Server time" />
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">My Reports (last 14 days)</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {/* Recharts needs the browser; render via a tiny client component */}
            <ReportsBarChartClient data={myReportsSeries} />
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Assigned Tasks Created (last 14 days)</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <TasksLineChartClient data={myTasksSeries} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
