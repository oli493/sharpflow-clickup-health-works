import { describe, expect, it } from 'vitest'
import { MOCK_SCAN } from '../mock/scan'
import { buildActionPlan } from './action-plan'
import type { ScanResult } from '../types'

describe('deterministic action plan', () => {
  it('builds at most five ranked actions', () => {
    const plan = buildActionPlan(MOCK_SCAN)
    expect(plan.items.length).toBe(5)
    expect(plan.items.map((a) => a.rank)).toEqual([1, 2, 3, 4, 5])
    expect(plan.totalConsidered).toBeGreaterThanOrEqual(5)
  })

  it('is deterministic for the same result', () => {
    const a = buildActionPlan(MOCK_SCAN)
    const b = buildActionPlan(MOCK_SCAN)
    expect(a).toEqual(b)
  })

  it('splits quick wins and strategic fixes', () => {
    const plan = buildActionPlan(MOCK_SCAN)
    expect(plan.quickWins.length).toBeGreaterThan(0)
    expect(plan.quickWins.every((a) => a.effort === 'Quick win')).toBe(true)
    expect(plan.strategic.every((a) => a.effort !== 'Quick win')).toBe(true)
    expect(plan.quickWins.length + plan.strategic.length).toBe(plan.items.length)
  })

  it('gives every action a complete, client-facing shape', () => {
    const plan = buildActionPlan(MOCK_SCAN)
    for (const action of plan.items) {
      expect(action.title.length).toBeGreaterThan(3)
      expect(action.category.length).toBeGreaterThan(0)
      expect(action.why.length).toBeGreaterThan(10)
      expect(action.move.length).toBeGreaterThan(10)
      expect(action.effort).toMatch(/Quick win|Small project|Consulting project/)
      expect(action.impact).toMatch(/High|Medium|Low/)
      expect(action.affected.length).toBeGreaterThan(0)
      expect(action.ownerHint.length).toBeGreaterThan(0)
    }
  })

  it('handles a report with no findings', () => {
    const empty: ScanResult = { ...MOCK_SCAN, findings: [], findingsSummary: { critical: 0, high: 0, opportunity: 0, total: 0 } }
    const plan = buildActionPlan(empty)
    expect(plan.items).toEqual([])
    expect(plan.quickWins).toEqual([])
    expect(plan.strategic).toEqual([])
    expect(plan.totalConsidered).toBe(0)
  })

  it('does not change the report score', () => {
    const before = MOCK_SCAN.overallScore
    buildActionPlan(MOCK_SCAN)
    expect(MOCK_SCAN.overallScore).toBe(before)
  })
})
