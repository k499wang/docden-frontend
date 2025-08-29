// lib/api.ts
import { z } from "zod";
import { SupabaseClient } from "@supabase/supabase-js";

/* -------------------- ENV -------------------- */

const EnvSchema = z.object({
  NEXT_PUBLIC_BACKEND_URL: z
    .string()
    .url("NEXT_PUBLIC_BACKEND_URL must be a valid URL")
    .transform((s) => s.replace(/\/+$/, "")),
});

const env = EnvSchema.parse({
  NEXT_PUBLIC_BACKEND_URL: process.env.NEXT_PUBLIC_BACKEND_URL,
});

/* -------------------- SCHEMAS -------------------- */
export const ReportStatusSchema = z.enum(["draft", "completed", "reviewed"]);

export const HealthStatusSchema = z.object({
  status: z.literal("healthy"),
});
export type HealthStatusDto = z.infer<typeof HealthStatusSchema>;

export const TaskCreateSchema = z.object({
  organization_id: z.string().min(1),
  task_name: z.string().min(1),
  task_description: z.string().min(1),
  labels: z.array(z.string()).nullish().default([]),
  // 🔴 This MUST exist or Zod will drop the field:
  assignee_user_ids: z.array(z.string()).nullish().default([]),
});

export type TaskCreateDto = z.infer<typeof TaskCreateSchema>;

/** PUBLIC: minimal, safe task shape returned by backend */
export const TaskOutPublicSchema = z.object({
  id: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
  // Backend may omit or send null for these user-facing fields
  title: z.string().nullish(),
  description: z.string().nullish(),
  labels: z.array(z.string()).nullish(),
});
export type TaskOutPublicDto = z.infer<typeof TaskOutPublicSchema>;

/** NEW: minimal file link exposed on TaskBrief */
export const TaskFileLinkMiniSchema = z.object({
  file_id: z.string(),
  url: z.string().url(),
});
export type TaskFileLinkMiniDto = z.infer<typeof TaskFileLinkMiniSchema>;

export const TaskBriefSchema = z.object({
  task_id: z.string(),
  title: z.string().nullish(),
  description: z.string().nullish(),
  files: z.array(TaskFileLinkMiniSchema).default([]),
});
export type TaskBriefDto = z.infer<typeof TaskBriefSchema>;

export const UploadResponseSchema = z.object({
  message: z.string(),
  task_id: z.string(),
});
export type UploadResponseDto = z.infer<typeof UploadResponseSchema>;

interface ApiResponse<T> {
  data: T | null;
  error: Error | null;
}

const FileTranscriptSchema = z.object({
  file_id: z.string(),
  s3_key: z.string(),
  content_type: z.string().nullish(),
  transcript_text: z.string(),
  raw_json: z.any().nullish(), // keep flexible for now
});
export type FileTranscriptDto = z.infer<typeof FileTranscriptSchema>;

const FileProcessResultSchema = z.object({
  file_id: z.string(),
  s3_key: z.string().nullish(),
  content_type: z.string().nullish(),
  transcript_chars: z.number(),
  status: z.enum(["ok", "skipped", "error"]),
  message: z.string().nullish(),
  duration_sec: z.number().nullish(),
});
export type FileProcessResultDto = z.infer<typeof FileProcessResultSchema>;

/** -------------------- EMS JSON (updated to your schema) -------------------- */
/** Vitals are an OBJECT (not an array), keys are strings or null. */
const EMSVitalsSchema = z
  .object({
    blood_pressure: z.string().nullish(),
    heart_rate: z.string().nullish(),
    respiratory_rate: z.string().nullish(),   // present for some patients
    oxygen_saturation: z.string().nullish(),
    pain_scale: z.string().nullish(),
    respiratory_status: z.string().nullish(), // present for others (e.g. “gasping”)
    gcs: z.string().nullish(),
  })
  .partial();

/** Each patient entry as per your example */
const EMSPatientSchema = z
  .object({
    name: z.string().nullish(),
    age: z.union([z.string(), z.number()]).nullish(), // your data may be "mid-sixties" or "33"
    sex: z.string().nullish(),
    identifiers: z.array(z.any()).nullish().default([]),
    chief_complaint: z.string().nullish(),
    assessment: z
      .object({
        vitals: EMSVitalsSchema.nullish().default({}),
        physical_exam: z.string().nullish(),
      })
      .partial(),
    interventions: z.array(z.union([z.string(), z.record(z.string(), z.any())])).nullish().default([]),
    past_medical_history: z.array(z.string()).nullish().default([]),
    impression: z.string().nullish(),
  })
  .partial();

/** Top-level ems_json matches your new shape */
const EMSJsonSchema = z
  .object({
    task_id: z.string().nullish(),
    organization_id: z.string().nullish(),
    run_info: z
      .object({
        incident_number: z.string().nullish(),
        location: z.string().nullish(),
        call_times: z
          .object({
            dispatch: z.string().nullish(),
            on_scene: z.string().nullish(),
            depart_scene: z.string().nullish(),
            at_hospital: z.string().nullish(),
          })
          .partial(),
      })
      .partial(),
    /** patients: an array of EMSPatient */
    patients: z.array(EMSPatientSchema).nullish().default([]),

    /** Transport + narrative remain top-level */
    transport: z
      .object({
        destination: z.string().nullish(),
        mode: z.string().nullish(),
        condition_on_arrival: z.string().nullish(),
      })
      .partial(),
    narrative: z.string().nullish(),
  })
  .partial()
  .passthrough(); // allow harmless extras from model/back-end without breaking

export type EMSJsonDto = z.infer<typeof EMSJsonSchema>;

export const ReportOutSchema = z.object({
  report_id: z.string(),
  task_id: z.string(),
  organization_id: z.string(),
  status: ReportStatusSchema,
  ems_json: EMSJsonSchema.default({}),
  // Backend may omit soap_note; getReportDetails maps missing -> ""
  soap_note: z.string(),
  transcripts: z.array(FileTranscriptSchema),
  processed: z.array(FileProcessResultSchema),
  skipped: z.array(FileProcessResultSchema),
  errors: z.array(FileProcessResultSchema),
});

export type ReportOutDto = z.infer<typeof ReportOutSchema>;

/** Summaries endpoint: only id, title, description */
export const ReportSummarySchema = z.object({
  report_id: z.string(),
  title: z.string(),
  description: z.string(),
  status: ReportStatusSchema,
});
export type ReportSummaryDto = z.infer<typeof ReportSummarySchema>;

export const ReportSummaryListSchema = z.object({
  items: z.array(ReportSummarySchema),
});
export type ReportSummaryListDto = z.infer<typeof ReportSummaryListSchema>;

/* -------------------- HELPERS -------------------- */

async function getSupabaseSessionToken(
  supabase: SupabaseClient
): Promise<string | null> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token || null;
}

async function fetchWithAuth(
  supabase: SupabaseClient,
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const token = await getSupabaseSessionToken(supabase);
  if (!token) throw new Error("User not authenticated");

  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);

  return fetch(`${env.NEXT_PUBLIC_BACKEND_URL}${url}`, { ...options, headers });
}

function qs(params: Record<string, string | number | undefined>) {
  const usp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && `${v}`.length > 0) usp.set(k, String(v));
  }
  const s = usp.toString();
  return s ? `?${s}` : "";
}

function humanizeZodIssues(issues: z.ZodIssue[]) {
  return issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ");
}

/* -------------------- REPORTS API -------------------- */

/**
 * Kick off report generation for a task.
 * NOTE: The backend returns immediately with a new report_id and runs the
 * heavy work in the background.
 *
 * Backend: GET /api/v1/report/generate?task_id=...&organization_id=...
 */
export async function generateTaskReport(
  supabase: SupabaseClient,
  taskId: string,
  organizationId: string
): Promise<ApiResponse<ReportOutDto>> {
  try {
    // strict input validation
    const tid = z.string().uuid("taskId must be a valid UUID").or(z.string().min(1)).parse(taskId);
    const oid = z
      .string()
      .uuid("organizationId must be a valid UUID")
      .or(z.string().min(1))
      .parse(organizationId);

    const url = `/api/v1/report/generate${qs({ task_id: tid, organization_id: oid })}`;

    const response = await fetchWithAuth(supabase, url, {
      method: "GET",
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      let detail = "";
      try {
        const j = await response.json();
        // Bedrock-style error bodies sometimes put detail.message
        detail = j?.detail?.message || j?.detail || j?.error || "";
      } catch {}
      throw new Error(`Failed to start report (${response.status})${detail ? `: ${detail}` : ""}`);
    }

    const raw = await response.json();
    const parsed = ReportOutSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(`ReportOut validation failed: ${humanizeZodIssues(parsed.error.issues)}`);
    }

    return { data: parsed.data, error: null };
  } catch (error) {
    return { data: null, error: error as Error };
  }
}

/**
 * List the current user's reports (id, title, description only).
 *
 * Backend: GET /api/v1/report/my-reports
 * Query params (all optional):
 *  - organization_id: string (UUID)
 *  - status: "draft" | "completed" | "reviewed"
 *  - limit: 1..50 (default 20)
 *  - offset: 0.. (default 0)
 */
export type ReportStatus = z.infer<typeof ReportStatusSchema>;

export interface ListMyReportsOptions {
  organizationId?: string;
  status?: ReportStatus;
  limit?: number; // 1..50
  offset?: number; // >= 0
}

export async function listMyReports(
  supabase: SupabaseClient,
  opts: ListMyReportsOptions = {}
): Promise<ApiResponse<ReportSummaryDto[]>> {
  try {
    // validate options with bounds
    const OptsSchema = z.object({
      organizationId: z.string().uuid().optional(),
      status: ReportStatusSchema.optional(),
      limit: z.number().int().min(1).max(50).default(20).optional(),
      offset: z.number().int().min(0).default(0).optional(),
    });
    const { organizationId, status, limit = 20, offset = 0 } = OptsSchema.parse(opts);

    const url = `/api/v1/report/my-reports${qs({
      organization_id: organizationId,
      status,
      limit,
      offset,
    })}`;

    const response = await fetchWithAuth(supabase, url, {
      method: "GET",
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      let detail = "";
      try {
        const j = await response.json();
        detail = j?.detail || "";
      } catch {}
      throw new Error(`Failed to list reports (${response.status})${detail ? `: ${detail}` : ""}`);
    }

    const raw = await response.json();
    const parsed = ReportSummaryListSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(`ReportSummaryList validation failed: ${humanizeZodIssues(parsed.error.issues)}`);
    }

    // Unwrap to a plain array for easier consumption
    return { data: parsed.data.items, error: null };
  } catch (error) {
    return { data: null, error: error as Error };
  }
}

/* -------------------- FILE UPLOAD API -------------------- */

/**
 * Upload a file for a given task + org.
 * Backend: POST /api/v1/upload/{task_id}/upload/{organization_id}
 */
export async function uploadFile(
  supabase: SupabaseClient,
  taskId: string,
  organizationId: string,
  file: File
): Promise<ApiResponse<UploadResponseDto>> {
  try {
    // validate inputs
    z.string().min(1).parse(taskId);
    z.string().min(1).parse(organizationId);

    // prepare multipart form
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetchWithAuth(
      supabase,
      `/api/v1/upload/${taskId}/upload/${organizationId}`,
      { method: "POST", body: formData }
    );

    if (!response.ok) {
      let detail = "";
      try {
        const j = await response.json();
        detail = j?.detail || "";
      } catch {}
      throw new Error(`Failed to upload file (${response.status})${detail ? `: ${detail}` : ""}`);
    }

    const raw = await response.json();
    const parsed = UploadResponseSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(`UploadResponse validation failed: ${humanizeZodIssues(parsed.error.issues)}`);
    }

    return { data: parsed.data, error: null };
  } catch (error) {
    return { data: null, error: error as Error };
  }
}

/* -------------------- API -------------------- */

export async function getReportDetails(
  supabase: SupabaseClient,
  reportId: string
): Promise<ApiResponse<ReportOutDto>> {
  try {
    const rid = z.string().min(1, "reportId is required").parse(reportId);

    const res = await fetchWithAuth(
      supabase,
      `/api/v1/report/${encodeURIComponent(rid)}/json`,
      { method: "GET" }
    );

    if (res.status === 409) {
      // Report exists but not finalized yet
      let detail: any = undefined;
      try {
        detail = await res.json();
      } catch {}
      const msg =
        detail?.message ||
        "Report not finalized yet. Try again shortly.";
      throw new Error(msg);
    }

    if (!res.ok) {
      let detail: any = undefined;
      try {
        detail = await res.json();
      } catch {}
      const extra =
        (detail?.detail && `: ${JSON.stringify(detail.detail)}`) ||
        (detail?.message && `: ${detail.message}`) ||
        "";
      throw new Error(`Failed to fetch report (${res.status})${extra}`);
    }

    // S3 blob shape:
    // {
    //   report_meta: { task_id, organization_id, ... },
    //   ems_json, soap_note, transcripts, processed, skipped, errors
    // }
    const raw = await res.json();

    const meta = (raw?.report_meta ?? {}) as {
      task_id?: string;
      organization_id?: string;
    };

    // Map S3 blob -> ReportOut shape expected by the app
    const shaped = {
      report_id: rid,
      task_id: meta.task_id ?? "",
      organization_id: meta.organization_id ?? "",
      status: "completed", // JSON is only returned once finalized
      ems_json: raw?.ems_json ?? {},
      soap_note: raw?.soap_note ?? "",
      transcripts: Array.isArray(raw?.transcripts) ? raw.transcripts : [],
      processed: Array.isArray(raw?.processed) ? raw.processed : [],
      skipped: Array.isArray(raw?.skipped) ? raw.skipped : [],
      errors: Array.isArray(raw?.errors) ? raw.errors : [],
    };

    const parsed = ReportOutSchema.safeParse(shaped);
    if (!parsed.success) {
      const issues = parsed.error.issues
        .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
        .join("; ");
      throw new Error(`ReportOut validation failed: ${issues}`);
    }

    return { data: parsed.data, error: null };
  } catch (error) {
    return { data: null, error: error as Error };
  }
}

export async function getHealthStatus(
  supabase: SupabaseClient
): Promise<ApiResponse<HealthStatusDto>> {
  try {
    const response = await fetchWithAuth(supabase, "/api/v1/health");
    if (!response.ok) {
      throw new Error(`Failed to fetch health status (${response.status})`);
    }
    const raw = await response.json();
    const parsed = HealthStatusSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(`HealthStatus validation failed: ${humanizeZodIssues(parsed.error.issues)}`);
    }
    return { data: parsed.data, error: null };
  } catch (error) {
    return { data: null, error: error as Error };
  }
}

export async function createTask(
  supabase: SupabaseClient,
  task: TaskCreateDto
): Promise<ApiResponse<TaskOutPublicDto>> {
  try {
    const validTask = TaskCreateSchema.parse(task);

    const response = await fetchWithAuth(supabase, "/api/v1/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validTask),
    });
    if (!response.ok) {
      let detail = "";
      try {
        const j = await response.json();
        detail = j?.detail || "";
      } catch {}
      throw new Error(`Failed to create task (${response.status})${detail ? `: ${detail}` : ""}`);
    }

    const raw = await response.json();
    const parsed = TaskOutPublicSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(`TaskOut (public) validation failed: ${humanizeZodIssues(parsed.error.issues)}`);
    }

    return { data: parsed.data, error: null };
  } catch (error) {
    return { data: null, error: error as Error };
  }
}

export async function listMyTasks(
  supabase: SupabaseClient
): Promise<ApiResponse<TaskBriefDto[]>> {
  try {
    const response = await fetchWithAuth(supabase, "/api/v1/tasks/my");
    if (!response.ok) {
      throw new Error(`Failed to list tasks (${response.status})`);
    }
    const raw = await response.json();
    const parsed = z.array(TaskBriefSchema).safeParse(raw);
    if (!parsed.success) {
      throw new Error(`TaskBrief[] validation failed: ${humanizeZodIssues(parsed.error.issues)}`);
    }
    return { data: parsed.data, error: null };
  } catch (error) {
    return { data: null, error: error as Error };
  }
}
