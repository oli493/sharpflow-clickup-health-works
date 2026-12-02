import type { ActionItem, ActionPlan } from './action-plan'

export type ActionPlanFilter = 'all' | 'quick' | 'strategic'

export const ACTION_PLAN_FILTERS: { key: ActionPlanFilter; label: string }[] = [
  { key: 'all', label: 'All actions' },
  { key: 'quick', label: 'Quick wins' },
  { key: 'strategic', label: 'Strategic fixes' },
]

export function filterActionPlan(plan: ActionPlan, filter: ActionPlanFilter): ActionItem[] {
  if (filter === 'quick') return plan.items.filter((a) => a.effort === 'Quick win')
  if (filter === 'strategic') return plan.items.filter((a) => a.effort !== 'Quick win')
  return plan.items
}

export function actionPlanToChecklist(plan: ActionPlan, workspaceName?: string): string {
  const title = workspaceName ? `# Action Plan — ${workspaceName}` : '# Action Plan'
  if (plan.items.length === 0) return `${title}\n\nNo actionable findings were detected.`

  const rows = plan.items.map((action) => {
    const lines = [
      `${action.rank}. **${action.title}** — ${action.effort} · ${action.impact} impact`,
      `   - Why: ${action.why}`,
      `   - Move: ${action.move}`,
      `   - Affected: ${action.affected}`,
      `   - Owner hint: ${action.ownerHint}`,
    ]
    if (action.target) lines.push(`   - Target: ${action.target}`)
    if (action.good) lines.push(`   - Good looks like: ${action.good}`)
    if (action.points && action.points !== 'No score penalty') lines.push(`   - Points: ${action.points}`)
    return lines.join('\n')
  })

  return `${title}\n\n${rows.join('\n\n')}`
}

function csvCell(value: string | number | undefined): string {
  const s = String(value ?? '')
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

export function actionPlanToCsv(plan: ActionPlan): string {
  const headers = [
    'Rank',
    'Action',
    'Category',
    'Severity',
    'Effort',
    'Impact',
    'Affected',
    'Owner hint',
    'Why',
    'Recommended move',
    'Target',
    'Good looks like',
    'Points impact',
  ]
  const rows = plan.items.map((action) => [
    action.rank,
    action.title,
    action.category,
    action.severity,
    action.effort,
    action.impact,
    action.affected,
    action.ownerHint,
    action.why,
    action.move,
    action.target ?? '',
    action.good ?? '',
    action.points ?? '',
  ])
  return [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
}

export function actionPlanCsvFilename(workspaceName?: string): string {
  const slug = (workspaceName ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `sharpflow-action-plan${slug ? `-${slug}` : ''}.csv`
}
