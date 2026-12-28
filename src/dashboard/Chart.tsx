import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { format } from '../data/stats'

export default function Chart({ title, data, x }: { title: string; data: { minutes: number }[]; x: 'name' | 'day' }) {
  return (
    <section className="panel min-w-0">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {data.some(d => d.minutes > 0) ? (
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={data}>
            <XAxis dataKey={x} stroke="var(--muted)" fontSize={12} />
            <YAxis stroke="var(--muted)" fontSize={12} width={36} unit="m" />
            <Tooltip formatter={v => [format(Number(v)), 'Studied']} contentStyle={{ background: 'var(--panel)', border: '1px solid var(--line)' }} cursor={{ fill: 'var(--line)', opacity: 0.4 }} />
            <Bar dataKey="minutes" fill="var(--accent)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      ) : <p className="text-(--muted)">No study time recorded in this period.</p>}
    </section>
  )
}
