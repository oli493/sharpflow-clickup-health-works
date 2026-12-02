import { describe, expect, it } from 'vitest'
import { MOCK_SCAN } from '../mock/scan'
import { buildActionPlan, type ActionItem, type ActionPlan } from './action-plan'
import {
  actionPlanCsvFilename,
  actionPlanToChecklist,
  actionPlanToCsv,
  filterActionPlan,
} from './action-plan-export'

const plan = buildActionPlan(MOCK_SCAN)

describe('action plan exports', () => {
  it('filters without changing the global rank numbers', () => {
    const quick = filterActionPlan(plan, 'quick')
    const strategic = filterActionPlan(plan, 'strategic')
    expect(quick.every((a) => a.effort === 'Quick win')).toBe(true)
    expect(strategic.every((a) => a.effort !== 'Quick win')).toBe(true)
    expect(quick.map((a) => a.rank)).toEqual([...quick.map((a) => a.rank)].sort((a, b) => a - b))
    expect(filterActionPlan(plan, 'all')).toEqual(plan.items)
  })

  it('builds a readable Markdown checklist', () => {
    const text = actionPlanToChecklist(plan, 'Studio Eleven54')
    expect(text).toContain('# Action Plan — Studio Eleven54')
    expect(text).toContain('1. **')
    expect(text).toContain('Why:')
    expect(text).toContain('Move:')
    expect(text).toContain('Affected:')
    expect(text).toContain('Owner hint:')
  })

  it('builds CSV with a header and one row per action', () => {
    const csv = actionPlanToCsv(plan)
    const lines = csv.split('\r\n')
    expect(lines[0]).toBe(
      'Rank,Action,Category,Severity,Effort,Impact,Affected,Owner hint,Why,Recommended move,Target,Good looks like,Points impact',
    )
    expect(lines).toHaveLength(plan.items.length + 1)
    expect(csv).toContain('Reduce overdue work')
  })

  it('escapes commas, quotes and newlines in CSV cells', () => {
    const item: ActionItem = {
      rank: 1,
      signalKey: 'overdue_rate',
      title: 'Fix, "quoted" work',
      category: 'Operational Health',
      severity: 'high',
      why: 'Why, with "quotes"\nand a newline',
      move: 'Do the thing',
      effort: 'Quick win',
      impact: 'High',
      affected: '12 tasks',
      ownerHint: 'Ops leads',
      points: 'Costs 2.0 overall points',
    }
    const one: ActionPlan = { items: [item], quickWins: [item], strategic: [], totalConsidered: 1 }
    const csv = actionPlanToCsv(one)
    expect(csv).toContain('"Fix, ""quoted"" work"')
    expect(csv).toContain('"Why, with ""quotes""\nand a newline"')
  })

  it('handles an empty plan', () => {
    const empty: ActionPlan = { items: [], quickWins: [], strategic: [], totalConsidered: 0 }
    expect(actionPlanToCsv(empty).split('\r\n')).toHaveLength(1)
    expect(actionPlanToChecklist(empty, 'Acme')).toContain('No actionable findings')
  })

  it('creates a safe CSV filename', () => {
    expect(actionPlanCsvFilename('Studio Eleven54')).toBe('sharpflow-action-plan-studio-eleven54.csv')
    expect(actionPlanCsvFilename()).toBe('sharpflow-action-plan.csv')
  })
})
