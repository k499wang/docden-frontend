"use client"

import { supabase } from "@/lib/supabase";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function RequireOrg({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const router = useRouter();

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push("/login"); return; }

      const { data: assignment, error } = await supabase
        .from("organization_assignment")
        .select("organization_id")
        .eq("user_id", user.id)
        .limit(1)
        .maybeSingle(); // safer for 0 rows

        console.log(assignment)

      if (error || !assignment) setHasAccess(false);
      else setHasAccess(true);

      setLoading(false);
    })();
  }, [router]);

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
    </div>
  );
  if (!hasAccess) return (
    <div className="mx-auto max-w-md p-6 text-center">
      <h1 className="text-xl font-semibold">Access pending</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Your account isn't assigned to an organization yet. Please contact the site admin.
      </p>
    </div>
  );
  return <>{children}</>;
}