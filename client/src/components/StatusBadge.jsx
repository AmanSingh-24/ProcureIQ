// Badge component displaying listing, new-item, or deal status labels.
const STYLES = {
  OPEN: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CLOSED: 'bg-slate-100 text-slate-700 border-slate-200',
  NEW: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  SUBMITTED: 'bg-amber-50 text-amber-700 border-amber-200',
  CONFIRMED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  NOT_SELECTED: 'bg-slate-100 text-slate-600 border-slate-200',
  NONE: 'bg-slate-100 text-slate-600 border-slate-200',
  NEEDS_REVIEW: 'bg-amber-50 text-amber-800 border-amber-200',
  VERIFIED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  DEMO: 'bg-purple-50 text-purple-700 border-purple-200',
  AI: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  TEMPLATE: 'bg-slate-100 text-slate-700 border-slate-200',
}

const LABELS = {
  OPEN: 'Open',
  CLOSED: 'Closed',
  NEW: 'New',
  SUBMITTED: 'Submitted',
  CONFIRMED: 'Confirmed',
  NOT_SELECTED: 'Not selected',
  NONE: 'Not extracted',
  NEEDS_REVIEW: 'Needs review',
  VERIFIED: 'Verified',
  DEMO: 'Demo data',
  AI: 'AI explanation',
  TEMPLATE: 'Template summary',
}

export default function StatusBadge({ status }) {
  const key = String(status || '').toUpperCase()
  const style = STYLES[key] || 'bg-slate-100 text-slate-700 border-slate-200'
  const label = LABELS[key] || status

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${style}`}
    >
      {label}
    </span>
  )
}
