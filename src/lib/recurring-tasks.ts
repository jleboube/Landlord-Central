/**
 * Recurring Tasks Utility
 * Handles calculations and generation of recurring maintenance task instances
 */

type RecurrenceUnit = 'DAYS' | 'WEEKS' | 'MONTHS' | 'YEARS'

/**
 * Calculate the next due date based on recurrence settings
 */
export function calculateNextDueDate(
  fromDate: Date,
  interval: number,
  unit: RecurrenceUnit
): Date {
  const nextDate = new Date(fromDate)

  switch (unit) {
    case 'DAYS':
      nextDate.setDate(nextDate.getDate() + interval)
      break
    case 'WEEKS':
      nextDate.setDate(nextDate.getDate() + interval * 7)
      break
    case 'MONTHS':
      nextDate.setMonth(nextDate.getMonth() + interval)
      break
    case 'YEARS':
      nextDate.setFullYear(nextDate.getFullYear() + interval)
      break
  }

  return nextDate
}

/**
 * Calculate the number of occurrences per year
 */
export function getOccurrencesPerYear(interval: number, unit: RecurrenceUnit): number {
  switch (unit) {
    case 'DAYS':
      return 365 / interval
    case 'WEEKS':
      return 52 / interval
    case 'MONTHS':
      return 12 / interval
    case 'YEARS':
      return 1 / interval
    default:
      return 1
  }
}

/**
 * Calculate the cost per occurrence from total budget
 */
export function calculateCostPerOccurrence(
  totalBudget: number,
  interval: number,
  unit: RecurrenceUnit
): number {
  const occurrencesPerYear = getOccurrencesPerYear(interval, unit)
  return totalBudget / occurrencesPerYear
}

/**
 * Calculate the annual cost from cost per occurrence
 */
export function calculateAnnualCost(
  costPerOccurrence: number,
  interval: number,
  unit: RecurrenceUnit
): number {
  const occurrencesPerYear = getOccurrencesPerYear(interval, unit)
  return costPerOccurrence * occurrencesPerYear
}

/**
 * Format recurrence pattern as human-readable string
 */
export function formatRecurrencePattern(
  interval: number,
  unit: RecurrenceUnit
): string {
  const unitLabel = unit.toLowerCase().replace('s', '')
  const plural = interval > 1 ? 's' : ''

  if (interval === 1) {
    switch (unit) {
      case 'DAYS':
        return 'Daily'
      case 'WEEKS':
        return 'Weekly'
      case 'MONTHS':
        return 'Monthly'
      case 'YEARS':
        return 'Annually'
    }
  }

  return `Every ${interval} ${unitLabel}${plural}`
}

/**
 * Get a list of upcoming occurrence dates
 */
export function getUpcomingOccurrences(
  startDate: Date,
  interval: number,
  unit: RecurrenceUnit,
  count: number = 5
): Date[] {
  const dates: Date[] = []
  let currentDate = new Date(startDate)

  for (let i = 0; i < count; i++) {
    currentDate = calculateNextDueDate(currentDate, interval, unit)
    dates.push(new Date(currentDate))
  }

  return dates
}

/**
 * Check if a task is due based on its next due date
 */
export function isTaskDue(nextDueDate: Date | null): boolean {
  if (!nextDueDate) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const dueDate = new Date(nextDueDate)
  dueDate.setHours(0, 0, 0, 0)
  return dueDate <= today
}

/**
 * Check if a task is due within a certain number of days
 */
export function isTaskDueSoon(
  nextDueDate: Date | null,
  withinDays: number = 7
): boolean {
  if (!nextDueDate) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const dueDate = new Date(nextDueDate)
  dueDate.setHours(0, 0, 0, 0)
  const diffTime = dueDate.getTime() - today.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  return diffDays >= 0 && diffDays <= withinDays
}

/**
 * Get the status label for a recurring task based on its due date
 */
export function getRecurringTaskStatus(
  nextDueDate: Date | null
): 'overdue' | 'due-today' | 'due-soon' | 'upcoming' | 'unknown' {
  if (!nextDueDate) return 'unknown'

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const dueDate = new Date(nextDueDate)
  dueDate.setHours(0, 0, 0, 0)

  const diffTime = dueDate.getTime() - today.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

  if (diffDays < 0) return 'overdue'
  if (diffDays === 0) return 'due-today'
  if (diffDays <= 7) return 'due-soon'
  return 'upcoming'
}

/**
 * Interface for recurring task cost summary
 */
export interface RecurringTaskCostSummary {
  costPerOccurrence: number
  annualCost: number
  occurrencesPerYear: number
  monthlyAverage: number
}

/**
 * Get comprehensive cost summary for a recurring task
 */
export function getRecurringTaskCostSummary(
  estimatedCost: number | null,
  totalBudget: number | null,
  costType: 'PER_OCCURRENCE' | 'TOTAL',
  interval: number,
  unit: RecurrenceUnit
): RecurringTaskCostSummary | null {
  if (!interval || !unit) return null

  const occurrencesPerYear = getOccurrencesPerYear(interval, unit)

  if (costType === 'PER_OCCURRENCE' && estimatedCost) {
    const annualCost = estimatedCost * occurrencesPerYear
    return {
      costPerOccurrence: estimatedCost,
      annualCost,
      occurrencesPerYear,
      monthlyAverage: annualCost / 12,
    }
  }

  if (costType === 'TOTAL' && totalBudget) {
    const costPerOccurrence = totalBudget / occurrencesPerYear
    return {
      costPerOccurrence,
      annualCost: totalBudget,
      occurrencesPerYear,
      monthlyAverage: totalBudget / 12,
    }
  }

  return null
}
