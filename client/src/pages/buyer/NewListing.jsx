// Buyer 3-step wizard page for creating a new renovation listing.
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { extractApiError } from '../../api/http.js'
import { listingsApi } from '../../api/listings.js'
import FormField from '../../components/FormField.jsx'

const CATEGORIES = ['MATERIAL', 'PAINT', 'FURNITURE']
const UNITS = ['sqft', 'litre', 'kg', 'piece', 'lot']
const STEP_LABELS = ['Basics', 'Items', 'Review & submit']

function createEmptyItem() {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    category: 'MATERIAL',
    name: '',
    specification: '',
    quantity: '',
    unit: 'sqft',
    budget: '',
  }
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

function validateBasics(basics) {
  const errors = {}
  const title = basics.title.trim()
  const maxDays = Number(basics.maxDays)
  const warranty = Number(basics.requiredWarrantyMonths)

  if (title.length < 5 || title.length > 100) {
    errors.title = 'Title must be between 5 and 100 characters'
  }
  if (basics.maxDays === '' || !Number.isInteger(maxDays) || maxDays < 1 || maxDays > 365) {
    errors.maxDays = 'Max delivery days must be a whole number between 1 and 365'
  }
  if (
    basics.requiredWarrantyMonths === '' ||
    !Number.isInteger(warranty) ||
    warranty < 0 ||
    warranty > 120
  ) {
    errors.requiredWarrantyMonths = 'Warranty must be a whole number between 0 and 120 months'
  }

  return errors
}

function validateItems(items) {
  const errors = {}
  if (items.length < 1) {
    errors.items = 'Add at least 1 item'
    return errors
  }
  if (items.length > 20) {
    errors.items = 'You can add at most 20 items'
    return errors
  }

  items.forEach((item, index) => {
    if (!CATEGORIES.includes(item.category)) {
      errors[`items.${index}.category`] = 'Select a valid category'
    }
    if (!item.name.trim()) {
      errors[`items.${index}.name`] = 'Item name is required'
    }
    const qty = Number(item.quantity)
    if (item.quantity === '' || !Number.isFinite(qty) || qty <= 0) {
      errors[`items.${index}.quantity`] = 'Quantity must be greater than 0'
    }
    if (!UNITS.includes(item.unit)) {
      errors[`items.${index}.unit`] = 'Select a valid unit'
    }
    const budget = Number(item.budget)
    if (item.budget === '' || !Number.isFinite(budget) || budget <= 0) {
      errors[`items.${index}.budget`] = 'Budget must be greater than 0'
    }
  })

  return errors
}

export default function NewListing() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [basics, setBasics] = useState({
    title: '',
    description: '',
    location: '',
    maxDays: '30',
    requiredWarrantyMonths: '12',
  })
  const [items, setItems] = useState([createEmptyItem()])
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function handleBasicsChange(event) {
    const { name, value } = event.target
    setBasics((prev) => ({ ...prev, [name]: value }))
    setErrors((prev) => ({ ...prev, [name]: undefined }))
    if (serverError) setServerError('')
  }

  function handleItemChange(index, field, value) {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    )
    setErrors((prev) => ({ ...prev, [`items.${index}.${field}`]: undefined, items: undefined }))
    if (serverError) setServerError('')
  }

  function addItem() {
    if (items.length >= 20) return
    setItems((prev) => [...prev, createEmptyItem()])
    setErrors((prev) => ({ ...prev, items: undefined }))
  }

  function removeItem(index) {
    if (items.length <= 1) return
    setItems((prev) => prev.filter((_, i) => i !== index))
    setErrors({})
  }

  function goToStep2() {
    const nextErrors = validateBasics(basics)
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }
    setErrors({})
    setStep(2)
  }

  function goToStep3() {
    const nextErrors = validateItems(items)
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }
    setErrors({})
    setStep(3)
  }

  async function handleSubmit() {
    setServerError('')
    const basicErrors = validateBasics(basics)
    const itemErrors = validateItems(items)
    const allErrors = { ...basicErrors, ...itemErrors }
    if (Object.keys(allErrors).length > 0) {
      setErrors(allErrors)
      setStep(Object.keys(basicErrors).length > 0 ? 1 : 2)
      return
    }

    setSubmitting(true)
    try {
      await listingsApi.create({
        title: basics.title.trim(),
        description: basics.description.trim(),
        location: basics.location.trim(),
        maxDays: Number(basics.maxDays),
        requiredWarrantyMonths: Number(basics.requiredWarrantyMonths),
        items: items.map((item) => ({
          category: item.category,
          name: item.name.trim(),
          specification: item.specification.trim(),
          quantity: Number(item.quantity),
          unit: item.unit,
          budget: Number(item.budget),
        })),
      })
      navigate('/buyer', { replace: true })
    } catch (err) {
      const parsed = extractApiError(err, 'Could not create listing. Please try again.')
      setServerError(parsed.message)
      if (Object.keys(parsed.fields).length > 0) {
        setErrors(parsed.fields)
        const hasBasicError = Object.keys(parsed.fields).some((key) => !key.startsWith('items'))
        setStep(hasBasicError ? 1 : 2)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const totalBudget = items.reduce((sum, item) => sum + (Number(item.budget) || 0), 0)

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">New procurement</h1>
          <p className="mt-1 text-sm text-slate-600">
            Line budgets stay private and are never shown to dealers.
          </p>
        </div>
        <Link
          to="/buyer"
          className="text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          Back to my listings
        </Link>
      </div>

      {/* Step indicator */}
      <ol className="grid grid-cols-3 gap-3">
        {STEP_LABELS.map((label, idx) => {
          const stepNumber = idx + 1
          const active = step === stepNumber
          const completed = step > stepNumber
          return (
            <li
              key={label}
              className={`rounded-xl border px-4 py-3 text-sm transition ${
                active
                  ? 'border-indigo-600 bg-indigo-50/70 text-indigo-800'
                  : completed
                    ? 'border-emerald-200 bg-emerald-50/60 text-emerald-800'
                    : 'border-slate-200 bg-white text-slate-500'
              }`}
            >
              <span className="block text-xs font-semibold uppercase tracking-wide">
                Step {stepNumber}
              </span>
              <span className="font-medium">{label}</span>
            </li>
          )
        })}
      </ol>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {serverError && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {serverError}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <FormField
              name="title"
              label="Listing title"
              value={basics.title}
              onChange={handleBasicsChange}
              placeholder="2BHK Living Room & Bedroom Renovation"
              hint="5–100 characters."
              error={errors.title}
              required
            />

            <div className="space-y-1.5">
              <label htmlFor="description" className="block text-sm font-medium text-slate-700">
                Description
              </label>
              <textarea
                id="description"
                name="description"
                rows={3}
                value={basics.description}
                onChange={handleBasicsChange}
                placeholder="Scope summary, site access notes, or preferred brands."
                className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              {errors.description && (
                <p className="text-xs font-medium text-red-600">{errors.description}</p>
              )}
            </div>

            <FormField
              name="location"
              label="Location"
              value={basics.location}
              onChange={handleBasicsChange}
              placeholder="Indiranagar, Bengaluru"
              error={errors.location}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                name="maxDays"
                label="Max delivery days"
                type="number"
                value={basics.maxDays}
                onChange={handleBasicsChange}
                hint="Whole number between 1 and 365."
                error={errors.maxDays}
                required
              />
              <FormField
                name="requiredWarrantyMonths"
                label="Required warranty (months)"
                type="number"
                value={basics.requiredWarrantyMonths}
                onChange={handleBasicsChange}
                hint="0 if no warranty is required (max 120)."
                error={errors.requiredWarrantyMonths}
                required
              />
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={goToStep2}
                className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
              >
                Continue to items
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Required items ({items.length}/20)
                </h2>
                <p className="text-xs text-slate-500">
                  Budget is the private tax-inclusive total for each line item (in ₹).
                </p>
              </div>
              <button
                type="button"
                onClick={addItem}
                disabled={items.length >= 20}
                className="rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-sm font-medium text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                + Add item
              </button>
            </div>

            {errors.items && (
              <p className="text-sm font-medium text-red-600">{errors.items}</p>
            )}

            <div className="space-y-4">
              {items.map((item, index) => (
                <div
                  key={item.key}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Item {index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeItem(index)}
                      disabled={items.length <= 1}
                      className="text-xs font-medium text-red-600 hover:text-red-700 disabled:cursor-not-allowed disabled:text-slate-400"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="space-y-1.5">
                      <label
                        htmlFor={`category-${index}`}
                        className="block text-sm font-medium text-slate-700"
                      >
                        Category <span className="text-red-500">*</span>
                      </label>
                      <select
                        id={`category-${index}`}
                        value={item.category}
                        onChange={(e) => handleItemChange(index, 'category', e.target.value)}
                        className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                      >
                        {CATEGORIES.map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                      {errors[`items.${index}.category`] && (
                        <p className="text-xs font-medium text-red-600">
                          {errors[`items.${index}.category`]}
                        </p>
                      )}
                    </div>

                    <FormField
                      id={`name-${index}`}
                      name={`name-${index}`}
                      label="Item name"
                      value={item.name}
                      onChange={(e) => handleItemChange(index, 'name', e.target.value)}
                      placeholder="Vitrified floor tiles"
                      error={errors[`items.${index}.name`]}
                      required
                    />

                    <FormField
                      id={`spec-${index}`}
                      name={`spec-${index}`}
                      label="Specification"
                      value={item.specification}
                      onChange={(e) => handleItemChange(index, 'specification', e.target.value)}
                      placeholder="600x600mm matte finish"
                      error={errors[`items.${index}.specification`]}
                    />

                    <FormField
                      id={`qty-${index}`}
                      name={`qty-${index}`}
                      label="Quantity"
                      type="number"
                      value={item.quantity}
                      onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                      placeholder="400"
                      error={errors[`items.${index}.quantity`]}
                      required
                    />

                    <div className="space-y-1.5">
                      <label
                        htmlFor={`unit-${index}`}
                        className="block text-sm font-medium text-slate-700"
                      >
                        Unit <span className="text-red-500">*</span>
                      </label>
                      <select
                        id={`unit-${index}`}
                        value={item.unit}
                        onChange={(e) => handleItemChange(index, 'unit', e.target.value)}
                        className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                      >
                        {UNITS.map((unit) => (
                          <option key={unit} value={unit}>
                            {unit}
                          </option>
                        ))}
                      </select>
                      {errors[`items.${index}.unit`] && (
                        <p className="text-xs font-medium text-red-600">
                          {errors[`items.${index}.unit`]}
                        </p>
                      )}
                    </div>

                    <FormField
                      id={`budget-${index}`}
                      name={`budget-${index}`}
                      label="Line budget (₹, tax-inclusive)"
                      type="number"
                      value={item.budget}
                      onChange={(e) => handleItemChange(index, 'budget', e.target.value)}
                      placeholder="28000"
                      error={errors[`items.${index}.budget`]}
                      required
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-between">
              <button
                type="button"
                onClick={() => {
                  setErrors({})
                  setStep(1)
                }}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Back
              </button>
              <button
                type="button"
                onClick={goToStep3}
                className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
              >
                Review & submit
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
              <h2 className="text-lg font-semibold text-slate-900">{basics.title}</h2>
              {basics.description && (
                <p className="mt-2 text-sm text-slate-600">{basics.description}</p>
              )}
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">Location</dt>
                  <dd className="mt-0.5 text-slate-900">{basics.location || 'Not specified'}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">Max delivery</dt>
                  <dd className="mt-0.5 text-slate-900">{basics.maxDays} days</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">Warranty</dt>
                  <dd className="mt-0.5 text-slate-900">
                    {basics.requiredWarrantyMonths} months
                  </dd>
                </div>
              </dl>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Item</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Qty</th>
                    <th className="px-4 py-3 text-right font-medium">Budget (tax-incl.)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {items.map((item) => (
                    <tr key={item.key}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{item.name}</p>
                        {item.specification && (
                          <p className="text-xs text-slate-500">{item.specification}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{item.category}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {item.quantity} {item.unit}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-900">
                        {formatCurrency(Number(item.budget) || 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50">
                  <tr>
                    <td colSpan={3} className="px-4 py-3 text-right text-sm font-medium text-slate-700">
                      Total private budget
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-bold text-slate-900">
                      {formatCurrency(totalBudget)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-between">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setStep(2)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Back to items
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Publishing listing...' : 'Publish listing'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
