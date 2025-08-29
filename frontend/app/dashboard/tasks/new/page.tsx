"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, ArrowLeft, Check, Shield } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";

import { supabase } from "@/lib/supabase";
import { createTask, type TaskCreateDto } from "@/lib/api";

/* ---------- Form schema (no org input) ---------- */
const FormSchema = z.object({
  task_name: z.string().min(1, "Title is required"),
  task_description: z.string().min(1, "Description is required"),
  labels_csv: z.string().optional(),
});
type FormValues = z.infer<typeof FormSchema>;

type Profile = {
  id: string;
  full_name: string | null;
  email: string | null;
};

type OrgMemberRow = {
  user_id: string;
  profiles: Profile | null; // joined row
};

function parseCsvLabels(csv?: string): string[] {
  if (!csv) return [];
  return csv
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function NewTaskPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);
  const [loadingOrg, setLoadingOrg] = React.useState(true);
  const [orgId, setOrgId] = React.useState<string | null>(null);
  const [orgError, setOrgError] = React.useState<string | null>(null);

  const [members, setMembers] = React.useState<OrgMemberRow[]>([]);
  const [selectedUserIds, setSelectedUserIds] = React.useState<string[]>([]);

  const form = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      task_name: "",
      task_description: "",
      labels_csv: "",
    },
  });

  // Fetch current user's org
  React.useEffect(() => {
    (async () => {
      setLoadingOrg(true);
      setOrgError(null);
      try {
        const { data: userData, error: userErr } = await supabase.auth.getUser();
        if (userErr) throw userErr;
        const user = userData.user;
        if (!user) throw new Error("Not signed in.");

        // Find the user's org
        const { data: orgRow, error: orgErr } = await supabase
          .from("organization_assignment")
          .select("organization_id")
          .eq("user_id", user.id)
          .limit(1)
          .maybeSingle();

        if (orgErr) throw orgErr;
        if (!orgRow?.organization_id) throw new Error("No organization assignment found.");

        const organizationId = orgRow.organization_id as string;
        setOrgId(organizationId);

        // Load org members (join to profiles for names/emails)
        const { data: memberRows, error: memberErr } = await supabase
          .from("organization_assignment")
          .select("user_id, profiles:profiles(id, full_name, email)")
          .eq("organization_id", organizationId);

        if (memberErr) throw memberErr;
        setMembers(memberRows ?? []);
      } catch (e: any) {
        setOrgError(e?.message ?? "Failed to load organization.");
      } finally {
        setLoadingOrg(false);
      }
    })();
  }, []);

  const toggleSelect = (uid: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]
    );
  };

  const onSubmit = async (values: FormValues) => {
    if (!orgId) {
      form.setError("root", { type: "org", message: "No organization found for this user." });
      return;
    }
    setSubmitting(true);
    try {
      const payload: TaskCreateDto = {
        organization_id: orgId,
        task_name: values.task_name,
        task_description: values.task_description,
        labels: parseCsvLabels(values.labels_csv),
        assignee_user_ids: selectedUserIds, // NEW
      };

      const { error } = await createTask(supabase, payload);
      if (error) throw error;

      router.push("/dashboard/tasks");
    } catch (e) {
      form.setError("root", {
        type: "server",
        message: e instanceof Error ? e.message : "Failed to create task",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-col items-center  p-6 space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={() => router.back()}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>

        <div className="flex items-center">
          {loadingOrg ? (
            <Badge variant="secondary" className="gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Loading org…
            </Badge>
          ) : orgId ? (
            <Badge variant="secondary" className="gap-2">
              <Shield className="h-3.5 w-3.5" />
              Org: {orgId.slice(0, 8)}…
            </Badge>
          ) : (
            <Badge variant="destructive">No org</Badge>
          )}
        </div>
      </div>

      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle>Create a Task</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="task_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Transcribe EMS shift log" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="task_description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea rows={4} placeholder="Short description (no PHI here)" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="labels_csv"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Labels (comma-separated)</FormLabel>
                    <FormControl>
                      <Input placeholder="urgent,ems,transcription" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Member checklist */}
                <div className="space-y-3">
                <div className="text-sm font-medium">Assign to</div>
                {loadingOrg ? (
                  <div className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading members…
                  </div>
                ) : orgError ? (
                  <p className="text-sm text-destructive">{orgError}</p>
                ) : members.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No members in this organization.</p>
                ) : (
                  <div className="max-h-60 overflow-y-auto border rounded-lg p-2">
                  <div className="grid grid-cols-1 gap-2">
                    {members.map((m) => {
                    const uid = m.user_id;
                    const name =
                      m.profiles?.full_name ||
                      m.profiles?.email ||
                      uid.slice(0, 8);
                    const checked = selectedUserIds.includes(uid);
                    return (
                      <label
                      key={uid}
                      className="flex items-center gap-3 rounded-lg border p-3 hover:bg-accent cursor-pointer"
                      >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => toggleSelect(uid)}
                      />
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">{name}</span>
                        {m.profiles?.email && (
                        <span className="text-xs text-muted-foreground">
                          {m.profiles.email}
                        </span>
                        )}
                      </div>
                      </label>
                    );
                    })}
                  </div>
                  </div>
                )}
                </div>

              {form.formState.errors.root && (
                <p className="text-sm text-destructive">
                  {form.formState.errors.root.message}
                </p>
              )}

              <div className="flex justify-end">
                <Button type="submit" disabled={submitting || !orgId || !!orgError}>
                  {submitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Creating…
                    </>
                  ) : (
                    <>
                      <Check className="mr-2 h-4 w-4" />
                      Create Task
                    </>
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
