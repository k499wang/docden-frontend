// app/dashboard/tasks/tasks-client.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Loader2,
  Plus,
  Upload,
  FileText,
  X,
  AlertTriangle,
  Paperclip,
  Download,
  ExternalLink,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";

import { supabase } from "@/lib/supabase";
import {
  uploadFile,
  generateTaskReport,
  type TaskBriefDto,
} from "@/lib/api";

export default function TasksClient({
  initialTasks,
  organizationId,
}: {
  initialTasks: TaskBriefDto[];
  organizationId: string | null;
}) {
  const router = useRouter();

  // Keep same state shape; initialize from server data instead of fetching on mount
  const [loading, setLoading] = React.useState(false);
  const [tasks, setTasks] = React.useState<TaskBriefDto[]>(initialTasks);
  const [busyUploadTask, setBusyUploadTask] = React.useState<string | null>(null);
  const [busyReportTask, setBusyReportTask] = React.useState<string | null>(null);

  const [uploadErrors, setUploadErrors] = React.useState<Record<string, string | null>>({});
  const [reportErrors, setReportErrors] = React.useState<Record<string, string | null>>({});

  // Helper to re-fetch via RSC and remount with fresh props
  const refreshFromServer = React.useCallback(() => {
    router.refresh();
  }, [router]);

  const errToMessage = (err: any): string => {
    const msg =
      (typeof err === "string" && err) ||
      err?.message ||
      err?.toString?.() ||
      "Something went wrong.";
    if (String(msg).includes("on-demand throughput isn’t supported")) {
      return `${msg} • Set BEDROCK_INFERENCE_PROFILE_ARN to a valid Inference Profile ARN.`;
    }
    return msg;
  };

  const handleUpload = async (taskId: string, file: File) => {
    try {
      if (!organizationId) throw new Error("Organization not loaded yet.");
      setBusyUploadTask(taskId);
      setUploadErrors((prev) => ({ ...prev, [taskId]: null }));

      if (!file.type.startsWith("audio/")) {
        throw new Error("Please select an audio file (audio/*).");
      }

      const { data, error } = await uploadFile(supabase, taskId, organizationId, file);
      if (error) throw error;

      toast?.({ title: "Upload scheduled", description: `Task ${data?.task_id}` });

      // Keep your behavior: refresh after upload so new file(s) appear immediately
      refreshFromServer();
    } catch (err: any) {
      console.error("Upload error", err);
      const msg = errToMessage(err);
      setUploadErrors((prev) => ({ ...prev, [taskId]: msg }));
      toast?.({ title: "Upload error", description: msg, variant: "destructive" });
    } finally {
      setBusyUploadTask(null);
    }
  };

  const handleGenerateReport = async (taskId: string) => {
    try {
      if (!organizationId) throw new Error("Organization not loaded yet.");
      setBusyReportTask(taskId);
      setReportErrors((prev) => ({ ...prev, [taskId]: null }));

      const { data, error } = await generateTaskReport(supabase, taskId, organizationId);
      if (error) throw error;

      toast?.({
        title: "Report started",
        description: "Redirecting to your reports…",
      });

      // Optional: refresh local tasks (status changes)
      refreshFromServer();

      // Redirect to reports hub
      router.push("/dashboard/reports");
    } catch (err: any) {
      console.error("Generate report error", err);
      const msg = errToMessage(err);
      setReportErrors((prev) => ({ ...prev, [taskId]: msg }));
      toast?.({ title: "Report error", description: msg, variant: "destructive" });
    } finally {
      setBusyReportTask(null);
    }
  };

  // ---- UI (same elements & structure as your original) ----

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4">
        <div className="relative">
          <div className="h-12 w-12 rounded-full border-2 border-gray-200"></div>
          <div className="absolute top-0 h-12 w-12 rounded-full border-2 border-blue-500 border-t-transparent animate-spin"></div>
        </div>
        <p className="text-gray-600 font-medium">Loading your tasks…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 tracking-tight">My Tasks</h1>
              <p className="mt-2 text-gray-600">Manage your audio uploads and generate reports</p>
            </div>
            <Button asChild size="lg" className="shadow-sm">
              <Link href="/dashboard/tasks/new">
                <Plus className="mr-2 h-5 w-5" />
                Add Task
              </Link>
            </Button>
          </div>
        </header>

        {tasks.length === 0 ? (
          <Card className="border-0 shadow-sm bg-white">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <div className="rounded-full bg-gray-100 p-4 mb-4">
                <FileText className="h-8 w-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No tasks yet</h3>
              <p className="text-gray-600 mb-6 max-w-sm">
                Get started by creating your first task to upload audio files and start report generation.
              </p>
              <Button asChild>
                <Link href="/dashboard/tasks/new">
                  <Plus className="mr-2 h-4 w-4" />
                  Create First Task
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {tasks.map((t) => (
              <TaskCard
                key={t.task_id}
                task={t}
                uploading={busyUploadTask === t.task_id}
                generating={busyReportTask === t.task_id}
                uploadError={uploadErrors[t.task_id] ?? null}
                reportError={reportErrors[t.task_id] ?? null}
                onDismissUploadError={() =>
                  setUploadErrors((prev) => ({ ...prev, [t.task_id]: null }))
                }
                onDismissReportError={() =>
                  setReportErrors((prev) => ({ ...prev, [t.task_id]: null }))
                }
                onUpload={handleUpload}
                onGenerate={handleGenerateReport}
                orgLoaded={!!organizationId}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function TaskCard({
  task,
  uploading,
  generating,
  uploadError,
  reportError,
  onDismissUploadError,
  onDismissReportError,
  onUpload,
  onGenerate,
  orgLoaded,
}: {
  task: TaskBriefDto;
  uploading: boolean;
  generating: boolean;
  uploadError: string | null;
  reportError: string | null;
  onDismissUploadError: () => void;
  onDismissReportError: () => void;
  onUpload: (taskId: string, file: File) => Promise<void>;
  onGenerate: (taskId: string) => Promise<void>;
  orgLoaded: boolean;
}) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [selectedName, setSelectedName] = React.useState<string>("");

  const pickFile = () => inputRef.current?.click();

  const onFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedName(file.name);

    if (!file.type.startsWith("audio/")) {
      toast?.({
        title: "Invalid file",
        description: "Please select an audio file.",
        variant: "destructive",
      });
      e.target.value = "";
      setSelectedName("");
      return;
    }

    try {
      await onUpload(task.task_id, file);
    } finally {
      if (inputRef.current) inputRef.current.value = "";
      setSelectedName("");
    }
  };

  return (
    <Card className="group hover:shadow-lg transition-all duration-200 border-0 overflow-hidden">
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between">
          <CardTitle className="text-lg font-semibold text-gray-900 leading-tight">
            {task.title ?? "Untitled task"}
          </CardTitle>
          <div className="flex items-center gap-2">
            {"files" in task && Array.isArray((task as any).files) && (
              <Badge variant="outline" className="text-xs">
                {(task as any).files.length} file{(task as any).files.length === 1 ? "" : "s"}
              </Badge>
            )}
            <Badge variant="secondary" className="text-xs font-mono">
              {task.task_id.slice(-6)}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {task.description ? (
          <p className="text-gray-600 text-sm leading-relaxed">{task.description}</p>
        ) : (
          <p className="text-gray-400 text-sm italic">No description provided</p>
        )}

        {"files" in task && Array.isArray((task as any).files) && (
          <div className="rounded-lg border bg-white/50 overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 bg-white border-b">
              <div className="flex items-center gap-2">
                <Paperclip className="h-4 w-4 text-gray-500" />
                <span className="text-sm font-medium text-gray-800">Files</span>
              </div>
              <span className="text-xs text-gray-500">
                {(task as any).files.length} total
              </span>
            </div>
            {(task as any).files.length === 0 ? (
              <div className="px-3 py-3 text-xs text-gray-500">No files uploaded yet.</div>
            ) : (
              <ul className="divide-y">
                {(task as any).files.map(
                  (f: { file_id: string; url: string }, idx: number) => (
                    <li key={f.file_id} className="px-3 py-2 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <Paperclip className="h-4 w-4 text-gray-400" />
                        <span className="truncate text-xs text-gray-700">
                          {idx + 1}. {f.file_id}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button asChild size="sm" variant="ghost">
                          <a href={f.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1">
                            <ExternalLink className="h-3 w-3" />
                            View
                          </a>
                        </Button>
                        <Button asChild size="sm" variant="outline">
                          <a href={f.url} download className="flex items-center gap-1">
                            <Download className="h-3 w-3" />
                            Download
                          </a>
                        </Button>
                      </div>
                    </li>
                  )
                )}
              </ul>
            )}
          </div>
        )}

        {/* Upload error */}
        {uploadError && (
          <Alert variant="destructive" className="border-red-200">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-4 w-4 mt-0.5" />
              <div className="flex-1">
                <AlertTitle className="text-sm font-semibold">Upload failed</AlertTitle>
                <AlertDescription className="text-xs text-red-700">
                  {uploadError}
                </AlertDescription>
              </div>
              <Button size="icon" variant="ghost" onClick={onDismissUploadError}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </Alert>
        )}

        {/* Report error */}
        {reportError && (
          <Alert variant="destructive" className="border-red-200">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-4 w-4 mt-0.5" />
              <div className="flex-1">
                <AlertTitle className="text-sm font-semibold">Report failed</AlertTitle>
                <AlertDescription className="text-xs text-red-700">
                  {reportError}
                </AlertDescription>
              </div>
              <Button size="icon" variant="ghost" onClick={onDismissReportError}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </Alert>
        )}

        <div className="flex flex-col gap-3 pt-2">
          <input
            ref={inputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={onFileChange}
          />

          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={pickFile}
              disabled={uploading}
              className="flex-1 bg-transparent"
            >
              {uploading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-2 h-4 w-4" />
              )}
              {uploading ? "Uploading…" : "Upload"}
            </Button>

            <Button
              onClick={() => onGenerate(task.task_id)}
              disabled={!orgLoaded || generating}
              className="flex-1"
            >
              {generating ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <FileText className="mr-2 h-4 w-4" />
              )}
              {generating ? "Generating…" : "Report"}
            </Button>
          </div>

          {selectedName && (
            <div className="text-xs text-gray-500 bg-gray-50 rounded-md px-3 py-2">
              <span className="font-medium">Selected:</span> {selectedName}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
