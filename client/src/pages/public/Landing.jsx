// Public landing page introducing ProcureIQ and its 3-step workflow.
import { Link } from 'react-router'

const STEPS = [
  {
    number: '01',
    title: 'Post your renovation listing',
    description:
      'List materials, paint, or furniture items with quantities, timelines, warranty expectations, and private line budgets.',
  },
  {
    number: '02',
    title: 'Dealers upload quotes',
    description:
      'Dealers browse open listings without seeing your budgets and submit their quotations as PDF or Excel files.',
  },
  {
    number: '03',
    title: 'Verify, score, and confirm',
    description:
      'Review extracted quote details, compare deterministic scores side by side, and confirm the best deal with confidence.',
  },
]

export default function Landing() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
      <section className="mx-auto max-w-3xl text-center">
        <span className="inline-flex rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
          Renovation Procurement Made Clear
        </span>
        <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Compare dealer quotes without the spreadsheet guesswork
        </h1>
        <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
          ProcureIQ turns PDF and Excel renovation quotations into verified, apples-to-apples
          comparisons so buyers pick the right dealer and dealers compete fairly.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            to="/signup"
            className="w-full rounded-lg bg-indigo-600 px-6 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 sm:w-auto"
          >
            Sign up
          </Link>
          <Link
            to="/login"
            className="w-full rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 sm:w-auto"
          >
            Log in
          </Link>
        </div>
      </section>

      <section className="mt-20">
        <h2 className="text-center text-2xl font-semibold tracking-tight text-slate-900">
          How it works
        </h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {STEPS.map((step) => (
            <div
              key={step.number}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <span className="inline-flex rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                Step {step.number}
              </span>
              <h3 className="mt-4 text-lg font-semibold text-slate-900">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
