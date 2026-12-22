// Recharts bar charts comparing adjusted totals and score breakdowns across deals.
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

function formatINR(value) {
  return `₹${Math.round(Number(value) || 0).toLocaleString('en-IN')}`
}

export default function ScoreChart({ results = [] }) {
  if (!Array.isArray(results) || results.length === 0) return null

  const totalData = results.map((r) => ({
    name: r.dealerLabel || r.dealId,
    adjustedTotal: Math.round(r.totals?.adjustedTotal || 0),
  }))

  const breakdownData = results.map((r) => ({
    name: r.dealerLabel || r.dealId,
    Price: Number((r.breakdown?.price || 0).toFixed(1)),
    Coverage: Number((r.breakdown?.coverage || 0).toFixed(1)),
    Spec: Number((r.breakdown?.specification || 0).toFixed(1)),
    Timeline: Number((r.breakdown?.timeline || 0).toFixed(1)),
    Warranty: Number((r.breakdown?.warranty || 0).toFixed(1)),
  }))

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-900">Adjusted total comparison (₹)</h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Includes line costs, tax, extra charges, unmapped lines, and missing item budgets.
        </p>
        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={totalData} margin={{ top: 8, right: 16, left: 12, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
              />
              <Tooltip formatter={(value) => [formatINR(value), 'Adjusted total']} />
              <Bar dataKey="adjustedTotal" fill="#4f46e5" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-900">Score breakdown (out of 100)</h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Price (40), Coverage (25), Spec (15), Timeline (10), Warranty (10).
        </p>
        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={breakdownData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="Price" stackId="score" fill="#4f46e5" />
              <Bar dataKey="Coverage" stackId="score" fill="#0ea5e9" />
              <Bar dataKey="Spec" stackId="score" fill="#10b981" />
              <Bar dataKey="Timeline" stackId="score" fill="#f59e0b" />
              <Bar dataKey="Warranty" stackId="score" fill="#64748b" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}
