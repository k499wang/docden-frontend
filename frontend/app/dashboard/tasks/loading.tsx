// app/dashboard/reports/loading.tsx
export default function ReportsLoading() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 h-10 w-64 rounded-lg bg-gray-200 animate-pulse" />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl bg-white ring-1 ring-gray-100" />
          ))}
        </div>
      </div>
    </div>
  )
}
