// app/dashboard/tasks/page.tsx
// Server Component: fetches organizationId + tasks, then hands off to the client UI

import { getSupabaseServerComponentClient } from "@/lib/serverSupabase";
import TasksClient from "./tasks-client";
import { listMyTasks, type TaskBriefDto } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function TasksPage() {
  const supabase = await getSupabaseServerComponentClient();

  // --- Fetch user
  const { data: auth } = await supabase.auth.getUser();
  const user = auth?.user ?? null;

  // --- Fetch organizationId
  let organizationId: string | null = null;
  if (user) {
    const { data: orgRow, error: orgErr } = await supabase
      .from("organization_assignment")
      .select("organization_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (!orgErr && orgRow?.organization_id) {
      organizationId = orgRow.organization_id;
    }
  }

  // --- Fetch tasks (server)
  let initialTasks: TaskBriefDto[] = [];
  try {
    const { data, error } = await listMyTasks(supabase);
    if (error) throw error;
    initialTasks = data ?? [];
  } catch {
    initialTasks = [];
  }

  return (
    <TasksClient
      initialTasks={initialTasks}
      organizationId={organizationId}
      userId={user?.id ?? null}        
    />
  );
}
