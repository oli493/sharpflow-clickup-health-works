import { magnitudeFor } from '../scoring/engine'
import { CATEGORIES, type Severity } from '../scoring/model'
import type { FindingResult, ScanResult } from '../types'

export type ActionEffort = 'Quick win' | 'Small project' | 'Consulting project'
export type ActionImpact = 'High' | 'Medium' | 'Low'

export interface ActionItem {
  rank: number
  signalKey: string
  title: string
  category: string
  severity: Severity
  why: string
  move: string
  effort: ActionEffort
  impact: ActionImpact
  affected: string
  ownerHint: string
  points?: string
  target?: string
  good?: string
  drill?: string
}

export interface ActionPlan {
  items: ActionItem[]
  quickWins: ActionItem[]
  strategic: ActionItem[]
  totalConsidered: number
}

type ActionMeta = { title: string; effort: ActionEffort; owner?: string }

const ACTION_META: Record<string, ActionMeta> = {
  avg_tasks_per_list: { title: 'Give thin Lists a clearer purpose', effort: 'Small project' },
  dormant_list_60: { title: 'Review Lists going quiet', effort: 'Quick win' },
  dormant_list_90: { title: 'Archive abandoned Lists', effort: 'Quick win' },
  fragmented_lists: { title: 'Consolidate thin Lists', effort: 'Small project' },
  empty_folders: { title: 'Clean up empty Folders', effort: 'Quick win' },

  statuses_per_workflow: { title: 'Simplify workflow statuses', effort: 'Consulting project' },
  unused_statuses: { title: 'Retire unused statuses', effort: 'Quick win' },
  duplicate_statuses: { title: 'Standardise duplicate statuses', effort: 'Small project' },
  time_in_status: { title: 'Unblock long-running statuses', effort: 'Consulting project' },

  custom_field_count: { title: 'Retire unused Custom Fields', effort: 'Small project' },
  cf_completion: { title: 'Raise Custom Field completion', effort: 'Consulting project' },
  cf_never_filled: { title: 'Delete never-filled fields', effort: 'Quick win' },
  missing_required_cf: { title: 'Enforce required Custom Fields', effort: 'Small project' },

  overdue_rate: { title: 'Reduce overdue work', effort: 'Quick win', owner: 'Ops leads' },
  stale_30_60: { title: 'Triage tasks untouched for a month', effort: 'Quick win' },
  stale_60_90: { title: 'Clear stalled work', effort: 'Quick win' },
  stale_90plus: { title: 'Archive abandoned tasks', effort: 'Quick win' },
  subtasks_under_closed: { title: 'Close or reopen orphaned subtasks', effort: 'Quick win' },
  creation_vs_completion: { title: 'Rebalance intake against delivery', effort: 'Consulting project' },
  wip: { title: 'Limit work in progress', effort: 'Consulting project' },

  inactive_members: { title: 'Review inactive members', effort: 'Quick win', owner: 'Team leads' },
  guest_ratio: { title: 'Review guest access', effort: 'Small project' },
  activity_concentration: { title: 'Spread adoption beyond one Space', effort: 'Consulting project' },
  comment_rate: { title: 'Increase task updates', effort: 'Quick win' },
  dormant_spaces: { title: 'Archive or re-engage dormant Spaces', effort: 'Small project' },

  time_tracking: { title: 'Adopt time tracking on client work', effort: 'Consulting project', owner: 'Delivery leads' },
  views: { title: 'Create useful saved Views', effort: 'Quick win' },
  dependencies: { title: 'Use dependencies on linked work', effort: 'Small project' },

  due_date_coverage: { title: 'Add due dates to open work', effort: 'Quick win', owner: 'Team leads' },
  ownership_coverage: { title: 'Assign owners to unowned work', effort: 'Quick win' },
  estimate_coverage: { title: 'Add estimates to planned work', effort: 'Small project' },
  distinct_workflows: { title: 'Standardise workflows', effort: 'Consulting project' },

  goals: { title: 'Set up Goals for key outcomes', effort: 'Small project' },
  docs: { title: 'Use Docs for key processes', effort: 'Small project' },
  custom_task_types: { title: 'Use Custom Task Types for repeatable work', effort: 'Small project' },
}

// Older/mock findings used display ids (f-overdue) before the report mapped
// findings back to their scoring signal keys. Keep them working without a
// database migration.
const SIGNAL_ALIASES: Record<string, string> = {
  'f-overdue': 'overdue_rate',
  'f-frag': 'fragmented_lists',
  'f-subtasks': 'subtasks_under_closed',
  'f-stale': 'stale_90plus',
  'f-customfields': 'cf_never_filled',
  'f-undated': 'due_date_coverage',
  'f-timetracking': 'time_tracking',
  'f-views': 'views',
  'f-quiet': 'inactive_members',
}

const CATEGORY_OWNER: Record<string, string> = {
  architecture: 'Space owners',
  workflow: 'Workspace admin',
  governance: 'Workspace admin',
  operational: 'Ops leads',
  adoption: 'Team leads',
  utilisation: 'Delivery leads',
  reporting: 'Team leads',
}

const CATEGORY_KEY_BY_NAME = new Map(CATEGORIES.map((c) => [c.name, c.key] as const))
const SIGNAL_INDEX = new Map(
  CATEGORIES.flatMap((category) =>
    category.signals.map((signal) => [signal.key, { signal, category }] as const),
  ),
)

const SEVERITY_WEIGHT: Record<Severity, number> = {
  critical: 1,
  high: 0.75,
  medium: 0.5,
  low: 0.25,
  opportunity: 0.1,
}

const SEVERITY_RANK: Record<Severity, number> = {
  critical: 5,
  high: 4,
  medium: 3,
  low: 2,
  opportunity: 1,
}

const EFFORT_FACTOR: Record<ActionEffort, number> = {
  'Quick win': 1,
  'Small project': 0.8,
  'Consulting project': 0.6,
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n))

function impactFor(severity: Severity): ActionImpact {
  if (severity === 'critical' || severity === 'high') return 'High'
  if (severity === 'medium') return 'Medium'
  return 'Low'
}

interface RankedAction extends ActionItem {
  priority: number
}

function rankFinding(finding: FindingResult): RankedAction {
  const signalKey = SIGNAL_ALIASES[finding.id] ?? finding.id
  const entry = SIGNAL_INDEX.get(signalKey)
  const meta = ACTION_META[signalKey]
  const categoryKey = entry?.category.key ?? CATEGORY_KEY_BY_NAME.get(finding.category) ?? ''
  const categoryWeight = entry?.category.weight ?? 10
  const effort = meta?.effort ?? 'Small project'

  // Reuse the scoring engine's magnitude so "how far past target" is consistent
  // with the score. If an older scan has no raw metric, use a neutral 0.5.
  let magnitude = 0.5
  if (entry && finding.metricValue !== undefined) {
    magnitude = clamp01((magnitudeFor(entry.signal, finding.metricValue) - 1) / 0.5)
  }

  const priority =
    SEVERITY_WEIGHT[finding.severity] *
    (categoryWeight / 20) *
    (0.55 + 0.45 * magnitude) *
    EFFORT_FACTOR[effort]

  return {
    rank: 0,
    signalKey,
    title: meta?.title ?? `Improve ${finding.title.toLowerCase()}`,
    category: finding.category,
    severity: finding.severity,
    why: finding.explanation,
    move: finding.recommendation,
    effort,
    impact: impactFor(finding.severity),
    affected: finding.affected ?? `${finding.metric} ${finding.metricLabel}`.trim(),
    ownerHint: meta?.owner ?? CATEGORY_OWNER[categoryKey] ?? 'Workspace admin',
    points: finding.impact,
    target: finding.target,
    good: finding.good,
    drill: finding.drill,
    priority,
  }
}

function byPriority(a: RankedAction, b: RankedAction): number {
  return (
    b.priority - a.priority ||
    SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] ||
    a.signalKey.localeCompare(b.signalKey)
  )
}

/**
 * Build the deterministic top-five Action Plan from the report findings.
 * No AI, no score changes: the same ScanResult always produces the same plan.
 */
export function buildActionPlan(result: ScanResult): ActionPlan {
  const ranked = result.findings.map(rankFinding).sort(byPriority)
  let selected = ranked.slice(0, 5)

  // Keep the plan useful as a sales conversation: if the top five are all one
  // effort type and the other type exists, promote the highest-ranked example.
  // The order remains deterministic.
  if (selected.length > 0) {
    if (!selected.some((a) => a.effort === 'Quick win')) {
      const promoted = ranked.find((a) => a.effort === 'Quick win' && !selected.includes(a))
      if (promoted) selected = [...selected.slice(0, 4), promoted]
    }
    if (!selected.some((a) => a.effort !== 'Quick win')) {
      const promoted = ranked.find((a) => a.effort !== 'Quick win' && !selected.includes(a))
      if (promoted) selected = [...selected.slice(0, 4), promoted]
    }
    selected = selected.sort(byPriority)
  }

  const items = selected.map((action, index) => ({ ...action, rank: index + 1 }))

  return {
    items,
    quickWins: items.filter((a) => a.effort === 'Quick win'),
    strategic: items.filter((a) => a.effort !== 'Quick win'),
    totalConsidered: ranked.length,
  }
}
