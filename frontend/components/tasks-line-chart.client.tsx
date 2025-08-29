// app/dashboard/tasks-line-chart.client.tsx
"use client"

import { ResponsiveContainer, LineChart, CartesianGrid, XAxis, YAxis, Tooltip, Line } from "recharts"

type SeriesPoint = { day: string; count: number }

export default function TasksLineChartClient({ data }: { data: SeriesPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="day" tickMargin={8} />
        <YAxis allowDecimals={false} />
        <Tooltip />
        <Line dataKey="count" type="monotone" />
      </LineChart>
    </ResponsiveContainer>
  )
}
