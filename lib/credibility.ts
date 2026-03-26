// Credibility Score Engine
// Works like a bank credit score — 0 to 100
// Based on payment history, order volume, and behavior

interface CustomerData {
  totalOrders: number
  onTimePayments: number
  latePayments: number
  defaultedPayments: number
  totalRevenue: number
  creditLimit: number
  currentBalance: number
  invoices: Array<{
    total: number
    amountPaid: number
    status: string
    dueDate?: string
    issueDate: string
  }>
}

export function calculateCredibilityScore(data: CustomerData): {
  score: number
  riskLevel: 'low' | 'medium' | 'high' | 'very_high'
  breakdown: Record<string, number>
  recommendation: string
  maxCreditRecommended: number
} {
  let score = 50 // start at neutral

  const breakdown: Record<string, number> = {}

  // 1. Payment History (40 points max) — most important factor
  const totalPayments = data.onTimePayments + data.latePayments + data.defaultedPayments
  if (totalPayments > 0) {
    const onTimeRate = data.onTimePayments / totalPayments
    const paymentScore = Math.round(onTimeRate * 40)
    breakdown['Payment History'] = paymentScore
    score = score - 20 + paymentScore // replace neutral 20 with actual
  } else {
    breakdown['Payment History'] = 0 // new customer, no history
  }

  // Penalty for defaults
  if (data.defaultedPayments > 0) {
    const defaultPenalty = Math.min(30, data.defaultedPayments * 10)
    score -= defaultPenalty
    breakdown['Default Penalty'] = -defaultPenalty
  }

  // 2. Order Volume (20 points max) — loyalty and relationship
  const volumeScore = Math.min(20, Math.floor(data.totalOrders / 2))
  breakdown['Order Volume'] = volumeScore
  score += volumeScore

  // 3. Revenue Generated (15 points max) — business value
  const revenueScore = Math.min(15, Math.floor(data.totalRevenue / 500000))
  breakdown['Revenue Generated'] = revenueScore
  score += revenueScore

  // 4. Current Debt vs Credit Limit (15 points max)
  if (data.creditLimit > 0) {
    const utilizationRate = data.currentBalance / data.creditLimit
    if (utilizationRate <= 0.3) {
      breakdown['Credit Utilization'] = 15
      score += 15
    } else if (utilizationRate <= 0.6) {
      breakdown['Credit Utilization'] = 10
      score += 10
    } else if (utilizationRate <= 0.9) {
      breakdown['Credit Utilization'] = 5
      score += 5
    } else {
      breakdown['Credit Utilization'] = 0
      score -= 5 // over limit penalty
    }
  }

  // 5. Recent behavior (10 points max) — last 3 invoices
  const recentInvoices = data.invoices
    .sort((a, b) => new Date(b.issueDate).getTime() - new Date(a.issueDate).getTime())
    .slice(0, 3)

  if (recentInvoices.length > 0) {
    const recentPaid = recentInvoices.filter(i => i.status === 'paid').length
    const recentScore = Math.round((recentPaid / recentInvoices.length) * 10)
    breakdown['Recent Behavior'] = recentScore
    score += recentScore
  }

  // Clamp score between 0 and 100
  score = Math.max(0, Math.min(100, Math.round(score)))

  // Determine risk level
  let riskLevel: 'low' | 'medium' | 'high' | 'very_high'
  let recommendation: string
  let maxCreditRecommended: number

  if (score >= 75) {
    riskLevel = 'low'
    recommendation = 'Excellent customer. Safe to extend generous credit terms. Priority relationship.'
    maxCreditRecommended = Math.max(data.creditLimit, data.totalRevenue * 0.3)
  } else if (score >= 55) {
    riskLevel = 'medium'
    recommendation = 'Reliable customer with minor concerns. Standard credit terms apply. Monitor regularly.'
    maxCreditRecommended = data.totalRevenue * 0.15
  } else if (score >= 35) {
    riskLevel = 'high'
    recommendation = 'Some payment issues detected. Reduce credit limit. Require deposit on large orders.'
    maxCreditRecommended = data.totalRevenue * 0.05
  } else {
    riskLevel = 'very_high'
    recommendation = 'High risk customer. Cash on delivery only. Do not extend credit until history improves.'
    maxCreditRecommended = 0
  }

  return { score, riskLevel, breakdown, recommendation, maxCreditRecommended }
}