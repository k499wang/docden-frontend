// app/dashboard/reports/[reportid]/page.tsx
import * as React from "react"
import Link from "next/link"

import {
  FileText,
  ArrowLeft,
  Activity,
  Clock,
  MapPin,
  AlertTriangle,
  Thermometer,
  Volume2,
  VolumeX,
  User,
  Stethoscope,
  ClipboardList,
} from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"

import { getReportDetails, type ReportOutDto } from "@/lib/api"
// IMPORTANT: use your **server** supabase client helper
import { getSupabaseServerComponentClient } from "@/lib/serverSupabase"
import { TranscriptFullText } from "./TranscriptsFullText"

function formatDateFromUnix(unix?: number | null) {
  if (!unix && unix !== 0) return "Not recorded"
  try {
    return new Date(unix * 1000).toLocaleString()
  } catch {
    return "Not recorded"
  }
}
function display(value: any): string {
  if (value === undefined || value === null) return "Not recorded"
  if (typeof value === "string" && value.trim() === "") return "Not recorded"
  if (Array.isArray(value) && value.length === 0) return "Not recorded"
  return String(value)
}

type RawItem = {
  id?: number
  type: "pronunciation" | "punctuation" | string
  start_time?: string
  end_time?: string
  alternatives?: { content: string; confidence?: string }[]
}

export default async function ReportDetailsPage({
  params,
}: {
  params: { reportid: string }
}) {
  const reportId = params?.reportid ?? ""

  // ---- Server-side fetch ----
  const supabase = await getSupabaseServerComponentClient()
  const { data, error } = await getReportDetails(supabase, reportId)

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="sm" asChild>
                <Link href="/dashboard/reports">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Reports
                </Link>
              </Button>
              <h1 className="text-2xl font-bold tracking-tight text-gray-900 flex items-center gap-2">
                <Activity className="h-6 w-6 text-red-600" />
                EMS Report
              </h1>
            </div>
          </div>
          <Alert variant="destructive" className="border-red-200 bg-red-50">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Unable to Load Report</AlertTitle>
            <AlertDescription className="text-red-700">
              {display(error?.message)}
            </AlertDescription>
          </Alert>
        </div>
      </div>
    )
  }

  const report = data as ReportOutDto
  const meta = (report as any)?.report_meta || {}
  const ems = (report as any)?.ems_json || {}

  const generatedAt = formatDateFromUnix(meta.generated_at_unix)

  // NEW SCHEMA: patients[]
  const patients: any[] = Array.isArray(ems.patients) ? ems.patients : []
  const runInfo = ems.run_info || {}
  const callTimes = (runInfo.call_times || {}) as Record<string, any>
  const transport = ems.transport || {}

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case "completed":
        return "bg-emerald-100 text-emerald-800 border-emerald-200"
      case "in_progress":
        return "bg-amber-100 text-amber-800 border-amber-200"
      case "failed":
        return "bg-red-100 text-red-800 border-red-200"
      default:
        return "bg-blue-100 text-blue-800 border-blue-200"
    }
  }

  const statusBadge = (
    <Badge
      variant="secondary"
      className={`rounded-full px-4 py-1.5 text-xs font-semibold border shadow-sm ${getStatusColor(
        ((report as any)?.status ?? "completed") as string,
      )}`}
    >
      {((report as any)?.status ?? "completed").replace("_", " ").toUpperCase()}
    </Badge>
  )

  const transcripts = (report as any)?.transcripts ?? []
  const selectedTranscript = transcripts?.[0]

  const vitalLabels: Record<string, string> = {
    blood_pressure: "Blood Pressure",
    heart_rate: "Heart Rate",
    respiratory_rate: "Respiratory Rate",
    oxygen_saturation: "SpO₂",
    pain_scale: "Pain",
    respiratory_status: "Resp. Status",
    gcs: "GCS",
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center justify-between bg-white/80 backdrop-blur-sm rounded-xl p-4 shadow-lg border border-white/20">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              asChild
              className="text-slate-600 hover:text-slate-900 hover:bg-slate-100/50"
            >
              <Link href="/dashboard/reports">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Reports
              </Link>
            </Button>
            <div className="h-6 w-px bg-slate-200" />
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
              <div className="p-1.5 bg-red-100 rounded-lg">
                <Activity className="h-5 w-5 text-red-600" />
              </div>
              EMS Report
              {statusBadge}
            </h1>
          </div>
          <div className="text-sm text-slate-600">Generated: {generatedAt}</div>
        </div>

        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Call Timeline */}
            <Card className="border-0 shadow-lg rounded-xl bg-white/80 backdrop-blur-sm border border-white/20 hover:shadow-xl transition-all duration-300">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2 text-blue-700">
                  <div className="p-1.5 bg-blue-100 rounded-lg">
                    <Clock className="h-4 w-4" />
                  </div>
                  Call Timeline
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm space-y-3">
                <EMSRow label="Dispatch Time" value={display(callTimes.dispatch)} icon={<Clock className="h-3 w-3" />} />
                <EMSRow label="On Scene" value={display(callTimes.on_scene)} icon={<MapPin className="h-3 w-3" />} />
                <EMSRow label="Depart Scene" value={display(callTimes.depart_scene)} />
                <EMSRow label="At Hospital" value={display(callTimes.at_hospital)} />
              </CardContent>
            </Card>

            {/* Transport */}
            <Card className="border-0 shadow-lg rounded-xl bg-white/80 backdrop-blur-sm border border-white/20 hover:shadow-xl transition-all duration-300">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2 text-emerald-700">
                  <div className="p-1.5 bg-emerald-100 rounded-lg">
                    <MapPin className="h-4 w-4" />
                  </div>
                  Transport Details
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm space-y-3">
                <EMSRow label="Destination" value={display(transport.destination)} />
                <EMSRow label="Transport Mode" value={display(transport.mode)} />
                <EMSRow label="Condition on Arrival" value={display(transport.condition_on_arrival)} priority />
              </CardContent>
            </Card>

            {/* Report Info */}
            <Card className="border-0 shadow-lg rounded-xl bg-white/80 backdrop-blur-sm border border-white/20 hover:shadow-xl transition-all duration-300">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2 text-purple-700">
                  <div className="p-1.5 bg-purple-100 rounded-lg">
                    <FileText className="h-4 w-4" />
                  </div>
                  Report Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm space-y-3">
                <EMSRow label="Total Patients" value={patients.length || "0"} priority />
                <EMSRow label="Report ID" value={reportId.slice(-8)} />
                <EMSRow label="Status" value={statusBadge} />
              </CardContent>
            </Card>
          </div>

          {patients.length > 0 && (
            <Card className="border-0 shadow-lg rounded-xl bg-white/80 backdrop-blur-sm border border-white/20">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2 text-red-700">
                  <div className="p-1.5 bg-red-100 rounded-lg">
                    <User className="h-5 w-5" />
                  </div>
                  Patient Information
                  <Badge variant="secondary" className="ml-auto bg-red-100 text-red-800">
                    {patients.length} Patient{patients.length > 1 ? "s" : ""}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {patients.map((patient, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-red-100 bg-gradient-to-br from-red-50/50 to-white p-4 shadow-sm"
                    >
                      <div className="flex items-center gap-2 mb-3">
                        <div className="flex items-center justify-center w-7 h-7 bg-red-600 text-white rounded-full text-sm font-bold">
                          P{idx + 1}
                        </div>
                        <h3 className="text-base font-semibold text-red-800">Patient {idx + 1}</h3>
                      </div>
                      <div className="space-y-2">
                        <EMSRow label="Name" value={display(patient?.name)} priority />
                        <EMSRow label="Age" value={display(patient?.age)} />
                        <EMSRow label="Sex" value={display(patient?.sex)} />
                        <EMSRow label="Chief Complaint" value={display(patient?.chief_complaint)} priority />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Card className="border-0 shadow-lg rounded-xl bg-white/80 backdrop-blur-sm border border-white/20">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2 text-orange-700">
                  <div className="p-1.5 bg-orange-100 rounded-lg">
                    <Stethoscope className="h-5 w-5" />
                  </div>
                  Clinical Assessment
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {patients.length === 0 ? (
                  <div className="text-center py-6 text-slate-500 bg-slate-50 rounded-lg">
                    No clinical assessment recorded
                  </div>
                ) : (
                  patients.map((patient, idx) => {
                    const vitals = (patient?.assessment?.vitals || {}) as Record<string, any>
                    const hasVitals = Object.values(vitals).some(
                      (v) => v !== null && v !== undefined && String(v).trim() !== "",
                    )

                    return (
                      <div
                        key={`assess-${idx}`}
                        className="rounded-lg border border-orange-100 bg-gradient-to-br from-orange-50/50 to-white p-4 shadow-sm"
                      >
                        <div className="flex items-center gap-2 mb-3">
                          <div className="flex items-center justify-center w-6 h-6 bg-orange-600 text-white rounded-full text-xs font-bold">
                            P{idx + 1}
                          </div>
                          <h4 className="text-base font-semibold text-orange-800">Patient {idx + 1} Assessment</h4>
                        </div>

                        <div className="space-y-3">
                          <EMSRow label="Physical Exam" value={display(patient?.assessment?.physical_exam)} />
                          <Separator className="bg-orange-200" />
                          <div>
                            <div className="text-sm font-semibold text-orange-700 mb-2 flex items-center gap-2">
                              <Thermometer className="h-4 w-4" />
                              Vital Signs
                            </div>
                            {!hasVitals ? (
                              <div className="text-sm text-slate-500 bg-slate-50 rounded-lg p-3 text-center">
                                No vitals recorded
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {Object.entries(vitals).map(([k, v]) => {
                                  if (v === null || v === undefined || String(v).trim() === "") return null
                                  return (
                                    <div
                                      key={k}
                                      className="flex items-center justify-between rounded-lg border border-orange-200 px-3 py-2 bg-white/60"
                                    >
                                      <span className="text-xs uppercase tracking-wide text-orange-600 font-medium">
                                        {vitalLabels[k] ?? k}
                                      </span>
                                      <span className="text-sm font-bold text-orange-800">{display(v)}</span>
                                    </div>
                                  )
                                })}
                              </div>
                            )}
                          </div>

                          <Separator className="bg-orange-200" />

                          <div>
                            <div className="text-sm font-semibold text-orange-700 mb-2 flex items-center gap-2">
                              <ClipboardList className="h-4 w-4" />
                              Interventions
                            </div>
                            {Array.isArray(patient?.interventions) && patient.interventions.length > 0 ? (
                              <div className="space-y-1.5">
                                {patient.interventions.slice(0, 10).map((iv: any, i: number) => (
                                  <div
                                    key={i}
                                    className="text-sm bg-white/60 rounded-lg p-2.5 border border-orange-100"
                                  >
                                    • {typeof iv === "string" ? iv : JSON.stringify(iv)}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="text-sm text-slate-500 bg-slate-50 rounded-lg p-2.5 text-center">
                                No interventions recorded
                              </div>
                            )}
                          </div>

                          <div>
                            <div className="text-sm font-semibold text-orange-700 mb-2">Past Medical History</div>
                            {Array.isArray(patient?.past_medical_history) && patient.past_medical_history.length > 0 ? (
                              <div className="space-y-1.5">
                                {patient.past_medical_history.slice(0, 10).map((hx: any, i: number) => (
                                  <div
                                    key={i}
                                    className="text-sm bg-white/60 rounded-lg p-2.5 border border-orange-100"
                                  >
                                    • {String(hx)}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="text-sm text-slate-500 bg-slate-50 rounded-lg p-2.5 text-center">
                                No medical history recorded
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
              </CardContent>
            </Card>

            {/* Impressions + Narrative */}
            <Card className="border-0 shadow-lg rounded-xl bg-white/80 backdrop-blur-sm border border-white/20">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2 text-teal-700">
                  <div className="p-1.5 bg-teal-100 rounded-lg">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  Clinical Impression & Narrative
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="text-sm font-semibold text-teal-700 mb-3">Clinical Impressions</div>
                  {patients.length === 0 ? (
                    <div className="text-center py-6 text-slate-500 bg-slate-50 rounded-lg">
                      No impressions recorded
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {patients.map((patient, idx) => (
                        <div
                          key={`imp-${idx}`}
                          className="rounded-lg border border-teal-100 bg-gradient-to-r from-teal-50/50 to-white px-3 py-2.5 shadow-sm"
                        >
                          <div className="flex items-start gap-2">
                            <div className="flex items-center justify-center w-5 h-5 bg-teal-600 text-white rounded-full text-xs font-bold mt-0.5">
                              P{idx + 1}
                            </div>
                            <div className="flex-1">
                              <div className="text-sm font-medium text-teal-800 mb-1">Patient {idx + 1}</div>
                              <div className="text-sm text-slate-700">{display(patient?.impression)}</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <Separator className="bg-teal-200" />

                <div>
                  <div className="text-sm font-semibold text-teal-700 mb-2">Narrative Report</div>
                  <div className="rounded-lg border border-teal-100 bg-gradient-to-br from-teal-50/30 to-white p-4 text-sm text-slate-700 whitespace-pre-wrap min-h-[5rem] shadow-sm leading-relaxed">
                    {display(ems.narrative)}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* SOAP */}
          <Card className="border-0 shadow-lg rounded-xl bg-white/80 backdrop-blur-sm border border-white/20">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2 text-indigo-700">
                <div className="p-1.5 bg-indigo-100 rounded-lg">
                  <FileText className="h-5 w-5" />
                </div>
                SOAP Documentation
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-indigo-100 bg-gradient-to-br from-indigo-50/30 to-white p-6 text-sm text-slate-800 whitespace-pre-wrap min-h-[6rem] shadow-sm leading-relaxed">
                {display((report as any)?.soap_note)}
              </div>
            </CardContent>
          </Card>

          {/* Audio transcripts (server-rendered; shows first transcript) */}
          <Card className="border-0 shadow-lg rounded-xl bg-white/80 backdrop-blur-sm border border-white/20">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2 text-slate-700">
                <div className="p-1.5 bg-slate-100 rounded-lg">
                  <Volume2 className="h-5 w-5" />
                </div>
                Audio Transcript Analysis
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {transcripts.length > 1 && (
                <div className="text-xs text-slate-600">
                  Showing analysis for <span className="font-semibold">Audio File 1</span>. (We can add a small client
                  selector to switch files if you want.)
                </div>
              )}

              <div>
                <h4 className="text-sm font-semibold text-slate-700 mb-3">Word-Level Analysis</h4>
                <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
                  <TranscriptWordsDisplay transcript={selectedTranscript} />
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-slate-700 mb-3">Complete Transcript</h4>
                <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
                  <TranscriptFullText transcript={selectedTranscript} />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

function EMSRow({
  label,
  value,
  icon,
  priority = false,
}: {
  label: string
  value: React.ReactNode
  icon?: React.ReactNode
  priority?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5">
      <span className="text-slate-600 font-medium text-xs uppercase tracking-wide flex items-center gap-1.5 min-w-0 flex-1">
        {icon}
        {label}
      </span>
      <span
        className={`text-right font-semibold break-words flex-1 ${
          priority ? "text-red-700 font-bold" : "text-slate-800"
        }`}
      >
        {value}
      </span>
    </div>
  )
}

function TranscriptWordsDisplay({ transcript }: { transcript: any }) {
  const items: RawItem[] = (transcript?.raw_json?.results?.items as RawItem[]) || []

  if (!items.length) {
    return (
      <div className="text-center py-12 px-4">
        <div className="p-4 bg-slate-100 rounded-full w-fit mx-auto mb-4">
          <VolumeX className="h-8 w-8 text-slate-400" />
        </div>
        <div className="text-sm font-medium text-slate-600 mb-2">Word-level analysis unavailable</div>
        <div className="text-xs text-slate-400">
          {transcript ? "Missing detailed transcription data" : "No transcript selected"}
        </div>
      </div>
    )
  }

  const getConfidenceColor = (confidence?: string) => {
    if (!confidence) return "bg-slate-100 text-slate-600 border-slate-200"
    const conf = Number(confidence)
    if (conf >= 0.9) return "bg-emerald-100 text-emerald-800 border-emerald-200"
    if (conf >= 0.7) return "bg-amber-100 text-amber-800 border-amber-200"
    return "bg-red-100 text-red-800 border-red-200"
  }

  const spokenItems = items.filter((i) => i.type !== "punctuation")
  const withConf = spokenItems.filter((i) => i.alternatives?.[0]?.confidence)
  const avg =
    withConf.length > 0
      ? (withConf.reduce((acc, i) => acc + Number(i.alternatives![0].confidence!), 0) / withConf.length) * 100
      : null

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center gap-4 text-xs pb-3 border-b border-slate-100">
        <span className="text-slate-600 font-semibold">Confidence Level:</span>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-emerald-200" />
          <span className="text-emerald-700 font-medium">High (90%+)</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-amber-200" />
          <span className="text-amber-700 font-medium">Medium (70-89%)</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-red-200" />
          <span className="text-red-700 font-medium">Low (&lt;70%)</span>
        </div>
      </div>

      <div className="space-y-2 max-h-72 overflow-y-auto">
        {spokenItems.map((item, idx) => {
          const alt = item.alternatives?.[0]
          const content = alt?.content ?? ""
          const confidence = alt?.confidence ? Number(alt.confidence) : null
          const confPct = confidence ? `${(confidence * 100).toFixed(1)}%` : "—"
          const start = item.start_time ? Number(item.start_time).toFixed(2) : ""
          const end = item.end_time ? Number(item.end_time).toFixed(2) : ""

          return (
            <div
              key={`${item.id ?? idx}-${content}-${start}`}
              className={`flex items-center justify-between p-3 rounded-lg border ${getConfidenceColor(
                alt?.confidence,
              )} hover:shadow-md transition-all duration-200`}
            >
              <div className="flex items-center gap-3">
                <span className="font-semibold text-sm">{content}</span>
                <span className="text-xs text-slate-500 font-mono bg-slate-100 px-2 py-1 rounded">
                  {start}s - {end}s
                </span>
              </div>
              <div className="flex items-center gap-2">
                {confidence !== null && <Progress value={confidence * 100} className="w-16 h-2" />}
                <span className="text-xs font-bold min-w-[2.5rem] text-right">{confPct}</span>
              </div>
            </div>
          )
        })}
      </div>

      <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 grid grid-cols-2 gap-4">
        <div className="flex justify-between">
          <span className="font-medium">Total words:</span>
          <span className="font-bold">{spokenItems.length}</span>
        </div>
        <div className="flex justify-between">
          <span className="font-medium">Avg confidence:</span>
          <span className="font-bold">{avg !== null ? `${avg.toFixed(0)}%` : "—"}</span>
        </div>
      </div>
    </div>
  )
}
