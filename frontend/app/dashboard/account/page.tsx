import { redirect } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { getSupabaseServerComponentClient } from "@/lib/serverSupabase"
export const dynamic = "force-dynamic" // personalized page

export default async function AccountPage() {
  const supabase = await getSupabaseServerComponentClient()

  // Auth (via cookies)
  const { data: { user }, error: userErr } = await supabase.auth.getUser()
  if (userErr || !user) redirect("/signin")

  // Profile (RLS enforces row visibility)
  const { data: profile, error: profileErr } = await supabase
    .from("profiles")
    .select("id,email,full_name,avatar_url")
    .single()

  // Fallbacks if row doesn't exist
  const fullName = profile?.full_name ?? null
  const email = profile?.email ?? user.email ?? ""
  const avatarUrl = profile?.avatar_url ?? ""

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Account</h1>
        <p className="text-muted-foreground">Your account information</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>Basic details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <Avatar className="h-20 w-20">
                <AvatarImage src={avatarUrl} />
                <AvatarFallback>
                  {(fullName?.[0] ?? email?.[0] ?? "?").toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Full name</div>
                <div className="text-base font-medium">{fullName ?? "—"}</div>
              </div>
            </div>

            <div className="grid grid-cols-3 items-center gap-2">
              <div className="col-span-1 text-sm text-muted-foreground">Email</div>
              <div className="col-span-2 text-sm">{email || "—"}</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Account Statistics</CardTitle>
            <CardDescription>Overview</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Row label="Account Created" value={fmtDate(user.created_at)} />
            <Row label="Last Sign In" value={fmtDate(user.last_sign_in_at)} />
            <Row label="Email Verified" value={user.email_confirmed_at ? "Yes" : "No"} />
            {/* Optional debug line if you want to see missing profile rows */}
            {/* <Row label="Profile Row" value={profileErr ? profileErr.code : "OK"} /> */}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-sm font-medium">{label}</span>
      <span className="text-sm text-muted-foreground">{value}</span>
    </div>
  )
}

function fmtDate(d: string | null | undefined) {
  return d ? new Date(d).toLocaleDateString() : "N/A"
}
