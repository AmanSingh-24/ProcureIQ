// Validates extracted quotation JSON and returns blocking and warning review flags.
import { z } from 'zod'

const extractedItemSchema = z.object({
  listingItemId: z.string().trim().min(1).nullable().optional().default(null),
  description: z.string().optional().default(''),
  quantity: z.coerce.number().finite().nullable().optional().default(null),
  unit: z.string().trim().nullable().optional().default(null),
  unitPrice: z.coerce.number().finite().nullable().optional().default(null),
  amount: z.coerce.number().finite().nullable().optional().default(null),
  specMatch: z.enum(['match', 'mismatch', 'unclear']).optional().default('unclear'),
  specNote: z.string().optional().default(''),
  sourceLine: z.string().optional().default(''),
})

const extraChargeSchema = z.object({
  label: z.string().trim().optional().default('Extra charge'),
  amount: z.coerce.number().finite().min(0).optional().default(0),
  sourceLine: z.string().optional().default(''),
})

export const extractedQuoteSchema = z.object({
  items: z.array(extractedItemSchema).default([]),
  taxIncluded: z.boolean().nullable().optional().default(null),
  taxRatePercent: z.coerce.number().finite().nullable().optional().default(null),
  extraCharges: z.array(extraChargeSchema).optional().default([]),
  deliveryDays: z.coerce.number().finite().nullable().optional().default(null),
  deliverySource: z.string().optional().default(''),
  warrantyMonths: z.coerce.number().finite().nullable().optional().default(null),
  warrantySource: z.string().optional().default(''),
  statedTotal: z.coerce.number().finite().nullable().optional().default(null),
})

function normalizeForMatch(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function sourceLineExists(sourceLine, normalizedDocumentText) {
  const needle = normalizeForMatch(sourceLine)
  if (!needle) return false
  return normalizedDocumentText.includes(needle)
}

export function verify({ data, listing, documentText = '' }) {
  // Preprocess empty strings to null for optional numeric fields before Zod coercion.
  const preparedInput = data && typeof data === 'object' ? { ...data } : {}
  const toNullableNumber = (value) => (value === '' || value === undefined ? null : value)

  preparedInput.taxRatePercent = toNullableNumber(preparedInput.taxRatePercent)
  preparedInput.deliveryDays = toNullableNumber(preparedInput.deliveryDays)
  preparedInput.warrantyMonths = toNullableNumber(preparedInput.warrantyMonths)
  preparedInput.statedTotal = toNullableNumber(preparedInput.statedTotal)

  if (Array.isArray(preparedInput.items)) {
    preparedInput.items = preparedInput.items.map((item) => ({
      ...item,
      listingItemId: item?.listingItemId === '' ? null : item?.listingItemId ?? null,
      quantity: toNullableNumber(item?.quantity),
      unit: item?.unit === '' ? null : item?.unit ?? null,
      unitPrice: toNullableNumber(item?.unitPrice),
      amount: toNullableNumber(item?.amount),
    }))
  }

  const parsed = extractedQuoteSchema.safeParse(preparedInput)
  if (!parsed.success) {
    const flags = parsed.error.issues.map((issue) => ({
      field: issue.path.join('.') || 'data',
      severity: 'blocking',
      message: issue.message,
    }))
    return {
      status: 'NEEDS_REVIEW',
      data: preparedInput,
      flags,
      blockingCount: flags.length,
      warningCount: 0,
    }
  }

  const normalizedData = parsed.data
  const flags = []
  const normalizedDoc = normalizeForMatch(documentText)

  const listingItems = Array.isArray(listing?.items) ? listing.items : []
  const listingItemMap = new Map(
    listingItems.map((item) => [String(item._id ?? item.id), item]),
  )

  const mappedCounts = new Map()

  normalizedData.items.forEach((item, index) => {
    const prefix = `items.${index}`
    const label = item.description || `Line ${index + 1}`

    // Blocking: missing unit price
    if (item.unitPrice === null || !Number.isFinite(item.unitPrice) || item.unitPrice <= 0) {
      flags.push({
        field: `${prefix}.unitPrice`,
        severity: 'blocking',
        message: `${label}: missing or invalid unit price`,
      })
    }

    // Mapping checks
    if (item.listingItemId === null) {
      flags.push({
        field: `${prefix}.listingItemId`,
        severity: 'warning',
        message: `${label}: quoted line does not match any listing item`,
      })
    } else if (!listingItemMap.has(item.listingItemId)) {
      flags.push({
        field: `${prefix}.listingItemId`,
        severity: 'blocking',
        message: `${label}: mapped to unknown listing item ID "${item.listingItemId}"`,
      })
    } else {
      const listingItem = listingItemMap.get(item.listingItemId)
      mappedCounts.set(item.listingItemId, (mappedCounts.get(item.listingItemId) || 0) + 1)

      // Blocking: unit differs from listing
      const quotedUnit = String(item.unit || '').trim().toLowerCase()
      const expectedUnit = String(listingItem.unit || '').trim().toLowerCase()
      if (!quotedUnit || quotedUnit !== expectedUnit) {
        flags.push({
          field: `${prefix}.unit`,
          severity: 'blocking',
          message: `${label}: unit "${item.unit || 'missing'}" differs from listing unit "${listingItem.unit}"`,
        })
      }

      // Warning: quantity differs from listing
      if (
        item.quantity !== null &&
        Number.isFinite(item.quantity) &&
        Math.abs(item.quantity - Number(listingItem.quantity)) > 1e-6
      ) {
        flags.push({
          field: `${prefix}.quantity`,
          severity: 'warning',
          message: `${label}: quoted quantity (${item.quantity}) differs from listing quantity (${listingItem.quantity})`,
        })
      }
    }

    // Warning: arithmetic mismatch (> ₹1)
    if (
      item.quantity !== null &&
      item.unitPrice !== null &&
      item.amount !== null &&
      Number.isFinite(item.quantity) &&
      Number.isFinite(item.unitPrice) &&
      Number.isFinite(item.amount)
    ) {
      const expectedAmount = item.quantity * item.unitPrice
      if (Math.abs(expectedAmount - item.amount) > 1) {
        flags.push({
          field: `${prefix}.amount`,
          severity: 'warning',
          message: `${label}: quantity × unit price (₹${expectedAmount}) differs from quoted amount (₹${item.amount})`,
        })
      }
    }

    // Warning: spec unclear
    if (item.specMatch === 'unclear') {
      flags.push({
        field: `${prefix}.specMatch`,
        severity: 'warning',
        message: `${label}: specification match is unclear`,
      })
    }

    // Warning: sourceLine not found in document text
    if (normalizedDoc && !sourceLineExists(item.sourceLine, normalizedDoc)) {
      flags.push({
        field: `${prefix}.sourceLine`,
        severity: 'warning',
        message: `${label}: source line could not be verified in the document text`,
      })
    }
  })

  // Blocking: two lines mapped to the same listing item
  for (const [listingItemId, count] of mappedCounts.entries()) {
    if (count > 1) {
      const listingItem = listingItemMap.get(listingItemId)
      flags.push({
        field: 'items',
        severity: 'blocking',
        message: `Multiple quoted lines (${count}) are mapped to "${listingItem?.name || listingItemId}"`,
      })
    }
  }

  // Blocking: tax basis unknown
  if (normalizedData.taxIncluded === null) {
    flags.push({
      field: 'taxIncluded',
      severity: 'blocking',
      message: 'Tax basis is unknown (specify whether tax is included or excluded)',
    })
  } else if (
    normalizedData.taxIncluded === false &&
    (normalizedData.taxRatePercent === null ||
      !Number.isFinite(normalizedData.taxRatePercent) ||
      normalizedData.taxRatePercent < 0)
  ) {
    flags.push({
      field: 'taxRatePercent',
      severity: 'blocking',
      message: 'Tax rate percent is required when tax is excluded',
    })
  }

  // Extra charge sourceLine checks
  normalizedData.extraCharges.forEach((charge, index) => {
    if (normalizedDoc && !sourceLineExists(charge.sourceLine, normalizedDoc)) {
      flags.push({
        field: `extraCharges.${index}.sourceLine`,
        severity: 'warning',
        message: `Extra charge "${charge.label}": source line could not be verified in the document text`,
      })
    }
  })

  // Warning: delivery missing or source line mismatch
  if (normalizedData.deliveryDays === null || !Number.isFinite(normalizedData.deliveryDays)) {
    flags.push({
      field: 'deliveryDays',
      severity: 'warning',
      message: 'Delivery timeline (days) is missing',
    })
  } else if (
    normalizedDoc &&
    !sourceLineExists(normalizedData.deliverySource, normalizedDoc)
  ) {
    flags.push({
      field: 'deliverySource',
      severity: 'warning',
      message: 'Delivery source line could not be verified in the document text',
    })
  }

  // Warning: warranty missing or source line mismatch
  if (normalizedData.warrantyMonths === null || !Number.isFinite(normalizedData.warrantyMonths)) {
    flags.push({
      field: 'warrantyMonths',
      severity: 'warning',
      message: 'Warranty period (months) is missing',
    })
  } else if (
    normalizedDoc &&
    !sourceLineExists(normalizedData.warrantySource, normalizedDoc)
  ) {
    flags.push({
      field: 'warrantySource',
      severity: 'warning',
      message: 'Warranty source line could not be verified in the document text',
    })
  }

  const blockingCount = flags.filter((flag) => flag.severity === 'blocking').length
  const warningCount = flags.filter((flag) => flag.severity === 'warning').length

  return {
    status: flags.length > 0 ? 'NEEDS_REVIEW' : 'VERIFIED',
    data: normalizedData,
    flags,
    blockingCount,
    warningCount,
  }
}
