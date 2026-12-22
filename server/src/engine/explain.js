// Generates structured comparison explanations via LLM with deterministic template fallback.
import { z } from 'zod'
import { env } from '../config/env.js'

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions'
const REQUEST_TIMEOUT_MS = 35000
const MAX_ATTEMPTS = 2

const explanationSchema = z.object({
  summary: z.string().trim().min(1),
  perDeal: z.array(
    z.object({
      dealId: z.string().trim().min(1),
      strengths: z.array(z.string().trim().min(1)).default([]),
      risks: z.array(z.string().trim().min(1)).default([]),
    }),
  ),
})

const SYSTEM_PROMPT = `You explain already-calculated renovation quote scores for a buyer.

Strict rules:
- You are given finalized scores, rankings, totals, missing items, unmapped items, flags, and source lines.
- NEVER calculate, recalculate, modify numbers, or change the ranking or recommended deal.
- Only cite numbers and facts that appear verbatim in the input data.
- Keep strengths and risks concise, practical, and evidence-based (referencing source lines when relevant).
- Return ONLY a single valid JSON object matching this exact schema (no markdown, no extra text):
{
  "summary": "2-3 sentence summary explaining why the #1 ranked deal is recommended and the key trade-offs.",
  "perDeal": [
    {
      "dealId": "exact dealId from input",
      "strengths": ["concise strength"],
      "risks": ["concise risk"]
    }
  ]
}`

function formatINR(amount) {
  return `₹${Math.round(Number(amount) || 0).toLocaleString('en-IN')}`
}

function parseJsonAnswer(rawContent) {
  if (typeof rawContent !== 'string' || !rawContent.trim()) {
    throw new Error('INVALID_JSON')
  }
  let cleaned = rawContent.replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
  const fenceMatch = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim()
  }
  const parsed = JSON.parse(cleaned)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('INVALID_JSON')
  }
  return parsed
}

function buildTemplateExplanation({ listing, results, recommendedDealId }) {
  const recommended = results.find((r) => r.dealId === recommendedDealId) || results[0]
  const runnerUp = results.find((r) => r.dealId !== recommended?.dealId)

  const summaryParts = []
  if (recommended) {
    const recName = recommended.dealerLabel || `Deal ${recommended.dealId}`
    summaryParts.push(
      `${recName} ranks #1 with a score of ${recommended.total.toFixed(1)}/100 and an adjusted total of ${formatINR(recommended.totals.adjustedTotal)}.`,
    )
    if (runnerUp) {
      const ruName = runnerUp.dealerLabel || `Deal ${runnerUp.dealId}`
      summaryParts.push(
        `${ruName} ranks #2 at ${runnerUp.total.toFixed(1)}/100 (${formatINR(runnerUp.totals.adjustedTotal)} adjusted total).`,
      )
    }
  }

  const perDeal = results.map((result) => {
    const strengths = []
    const risks = []

    if (result.rank === 1) {
      strengths.push(`Highest overall score (${result.total.toFixed(1)}/100)`)
    }
    if (result.counts.quotedItems === result.counts.totalItems) {
      strengths.push(`Covers all ${result.counts.totalItems} requested items`)
    }
    if (result.counts.matchingItems === result.counts.totalItems) {
      strengths.push('All requested specifications match')
    }
    if (
      typeof result.data?.deliveryDays === 'number' &&
      result.data.deliveryDays <= listing.maxDays
    ) {
      strengths.push(
        `Meets delivery target (${result.data.deliveryDays} days vs max ${listing.maxDays} days)`,
      )
    }
    if (listing.requiredWarrantyMonths === 0) {
      strengths.push('No warranty required by the listing')
    } else if (
      typeof result.data?.warrantyMonths === 'number' &&
      result.data.warrantyMonths >= listing.requiredWarrantyMonths
    ) {
      strengths.push(
        `Meets warranty requirement (${result.data.warrantyMonths} months vs ${listing.requiredWarrantyMonths} required)`,
      )
    }

    if (result.missingItems.length > 0) {
      const names = result.missingItems.map((m) => m.name).join(', ')
      risks.push(
        `Missing ${result.missingItems.length} requested item(s): ${names} (budget of ${formatINR(result.totals.missingItemsBudget)} added)`,
      )
    }
    if ((result.unmappedItems || []).length > 0) {
      risks.push(
        `Includes ${result.unmappedItems.length} unmapped line(s) totaling ${formatINR(result.totals.unmappedSubtotal)}`,
      )
    }
    if (result.data?.deliveryDays == null) {
      risks.push('Delivery timeline not specified')
    } else if (result.data.deliveryDays > listing.maxDays) {
      risks.push(
        `Late delivery: ${result.data.deliveryDays} days (exceeds max ${listing.maxDays} days)`,
      )
    }
    if (listing.requiredWarrantyMonths > 0) {
      if (result.data?.warrantyMonths == null) {
        risks.push('Warranty period not specified')
      } else if (result.data.warrantyMonths < listing.requiredWarrantyMonths) {
        risks.push(
          `Shorter warranty: ${result.data.warrantyMonths} months (below ${listing.requiredWarrantyMonths} required)`,
        )
      }
    }
    for (const flag of result.flags || []) {
      if (flag?.message && risks.length < 6) {
        risks.push(flag.message)
      }
    }

    if (strengths.length === 0) {
      strengths.push(`Adjusted total of ${formatINR(result.totals.adjustedTotal)}`)
    }
    if (risks.length === 0) {
      risks.push('No major issues flagged during verification')
    }

    return {
      dealId: result.dealId,
      strengths,
      risks,
    }
  })

  return {
    summary: summaryParts.join(' ') || 'Comparison completed based on verified quotation data.',
    perDeal,
  }
}

function validateAgainstDealIds(parsed, expectedDealIds) {
  const checked = explanationSchema.safeParse(parsed)
  if (!checked.success) {
    throw new Error('INVALID_SCHEMA')
  }

  const expectedSet = new Set(expectedDealIds)
  const actualSet = new Set(checked.data.perDeal.map((item) => item.dealId))
  if (expectedSet.size !== actualSet.size) {
    throw new Error('MISMATCHED_DEAL_IDS')
  }
  for (const id of expectedSet) {
    if (!actualSet.has(id)) {
      throw new Error('MISMATCHED_DEAL_IDS')
    }
  }

  return checked.data
}

async function callGroqExplainOnce({ userPrompt, timeoutMs }) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.LLM_API_KEY}`,
      },
      body: JSON.stringify({
        model: env.LLM_MODEL,
        temperature: 0,
        reasoning_effort: 'low',
        max_completion_tokens: 4096,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new Error(`HTTP_${response.status}`)
    }

    const body = await response.json()
    return parseJsonAnswer(body?.choices?.[0]?.message?.content)
  } finally {
    clearTimeout(timer)
  }
}

export async function explain({
  listing,
  results,
  recommendedDealId,
  lowestAdjustedTotal,
  timeoutMs = REQUEST_TIMEOUT_MS,
}) {
  const expectedDealIds = results.map((r) => r.dealId)

  if (!env.LLM_API_KEY || !env.LLM_MODEL) {
    return {
      explanation: buildTemplateExplanation({ listing, results, recommendedDealId }),
      explanationSource: 'TEMPLATE',
    }
  }

  const promptPayload = {
    listing: {
      title: listing.title,
      maxDays: listing.maxDays,
      requiredWarrantyMonths: listing.requiredWarrantyMonths,
      itemCount: listing.items?.length || 0,
    },
    lowestAdjustedTotal,
    recommendedDealId,
    results: results.map((r) => ({
      dealId: r.dealId,
      dealerLabel: r.dealerLabel,
      rank: r.rank,
      total: r.total,
      breakdown: r.breakdown,
      totals: r.totals,
      counts: r.counts,
      missingItems: r.missingItems,
      unmappedItems: r.unmappedItems,
      flags: r.flags || [],
      sourceLines: (r.data?.items || []).map((it) => it.sourceLine).filter(Boolean),
      deliveryDays: r.data?.deliveryDays ?? null,
      deliverySource: r.data?.deliverySource || '',
      warrantyMonths: r.data?.warrantyMonths ?? null,
      warrantySource: r.data?.warrantySource || '',
    })),
  }

  const userPrompt = JSON.stringify(promptPayload, null, 2)

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const parsed = await callGroqExplainOnce({ userPrompt, timeoutMs })
      const validated = validateAgainstDealIds(parsed, expectedDealIds)
      return {
        explanation: validated,
        explanationSource: 'AI',
      }
    } catch {
      if (attempt === MAX_ATTEMPTS) {
        return {
          explanation: buildTemplateExplanation({ listing, results, recommendedDealId }),
          explanationSource: 'TEMPLATE',
        }
      }
    }
  }

  return {
    explanation: buildTemplateExplanation({ listing, results, recommendedDealId }),
    explanationSource: 'TEMPLATE',
  }
}
