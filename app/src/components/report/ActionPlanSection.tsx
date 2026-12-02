'use client'

import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Button, IconCheck, IconDownload, Panel } from '../ui'
import { severityMeta } from '../../lib/format'
import { useDrill } from './Drill'
import {
  ACTION_PLAN_FILTERS,
  actionPlanCsvFilename,
  actionPlanToChecklist,
  actionPlanToCsv,
  filterActionPlan,
  type ActionPlanFilter,
} from '../../lib/report/action-plan-export'
import type { ActionItem, ActionPlan } from '../../lib/report/action-plan'

const CALENDLY = 'https://calendly.com/oli-sharpflowconsulting/clickup-health-discussion'

function ActionCard({
  action,
  index,
  onDrill,
}: {
  action: ActionItem
  index: number
  onDrill: (drill: string) => void
}) {
  const sev = severityMeta[action.severity]

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.45, delay: Math.min(index * 0.05, 0.2), ease: [0.16, 1, 0.3, 1] }}
    >
      <Panel className="h-full p-4">
        <div className="flex items-start gap-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-ink font-mono text-[12px] text-lime">
            {action.rank}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="font-display text-[14px] font-medium leading-snug text-txt-primary">{action.title}</h3>
              <span
                className="rounded-full px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest"
                style={{ background: sev.soft, color: sev.color }}
              >
                {sev.label}
              </span>
            </div>
            <div className="mt-1 font-mono text-[10px] text-txt-faint">{action.category}</div>
          </div>
        </div>

        <p className="mt-3 text-[12px] leading-relaxed text-txt-muted">{action.why}</p>

        <div className="mt-3 rounded-lg bg-brand-ink/[0.03] px-3 py-2">
          <div className="font-mono text-[9px] uppercase tracking-widest text-brand-glow">Recommended move</div>
          <p className="mt-1 text-[11.5px] leading-relaxed text-txt-muted">{action.move}</p>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="rounded-full border border-line px-2.5 py-1 font-mono text-[9px] uppercase tracking-widest text-txt-muted">
            {action.effort}
          </span>
          <span className="rounded-full border border-line px-2.5 py-1 font-mono text-[9px] uppercase tracking-widest text-txt-muted">
            {action.impact} impact
          </span>
          <span className="rounded-full border border-line px-2.5 py-1 font-mono text-[9px] uppercase tracking-widest text-txt-faint">
            {action.affected}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <span className="font-mono text-[10px] text-txt-faint">Owner hint: {action.ownerHint}</span>
          {action.drill && (
            <button
              onClick={() => onDrill(action.drill!)}
              className="font-mono text-[10px] uppercase tracking-widest text-brand-glow transition-colors hover:text-brand"
            >
              View affected items -&gt;
            </button>
          )}
        </div>
        {action.points && action.points !== 'No score penalty' && (
          <div className="mt-2 font-mono text-[9px] uppercase tracking-widest text-magenta">{action.points}</div>
        )}
      </Panel>
    </motion.div>
  )
}

export default function ActionPlanSection({
  plan,
  workspaceName,
}: {
  plan: ActionPlan
  workspaceName?: string
}) {
  const { open } = useDrill()
  const [filter, setFilter] = useState<ActionPlanFilter>('all')
  const [copied, setCopied] = useState(false)
  const [downloaded, setDownloaded] = useState(false)
  const visible = useMemo(() => filterActionPlan(plan, filter), [plan, filter])

  if (plan.items.length === 0) {
    return (
      <Panel className="p-6">
        <p className="text-[13px] text-txt-muted">
          No actionable findings were detected in this scan. That usually means the workspace is already in good shape.
        </p>
      </Panel>
    )
  }

  const counts: Record<ActionPlanFilter, number> = {
    all: plan.items.length,
    quick: plan.quickWins.length,
    strategic: plan.strategic.length,
  }

  async function copyChecklist() {
    const text = actionPlanToChecklist(plan, workspaceName)
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
      } else {
        throw new Error('clipboard unavailable')
      }
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      textarea.remove()
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  function downloadCsv() {
    const blob = new Blob([actionPlanToCsv(plan)], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = actionPlanCsvFilename(workspaceName)
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    setDownloaded(true)
    window.setTimeout(() => setDownloaded(false), 2000)
  }

  return (
    <div>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Panel className="p-4">
          <div className="font-mono text-[9px] uppercase tracking-widest text-txt-faint">Prioritised actions</div>
          <div className="mt-1 font-mono text-3xl text-txt-primary">{plan.items.length}</div>
          <div className="mt-1 text-[11px] text-txt-muted">Ranked deterministically from the findings.</div>
        </Panel>
        <Panel className="p-4">
          <div className="font-mono text-[9px] uppercase tracking-widest text-txt-faint">Quick wins</div>
          <div className="mt-1 font-mono text-3xl text-brand-glow">{plan.quickWins.length}</div>
          <div className="mt-1 text-[11px] text-txt-muted">Low effort, visible score lift.</div>
        </Panel>
        <Panel className="p-4">
          <div className="font-mono text-[9px] uppercase tracking-widest text-txt-faint">Strategic fixes</div>
          <div className="mt-1 font-mono text-3xl text-magenta">{plan.strategic.length}</div>
          <div className="mt-1 text-[11px] text-txt-muted">Bigger structural gains, more effort.</div>
        </Panel>
      </div>

      <div className="mx-auto mb-4 flex max-w-[900px] flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter actions">
          {ACTION_PLAN_FILTERS.map((item) => {
            const active = filter === item.key
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(item.key)}
                className={`rounded-full border px-3 py-1.5 font-mono text-[9px] uppercase tracking-widest transition-colors ${
                  active
                    ? 'border-brand-ink bg-brand-ink text-white'
                    : 'border-line bg-white text-txt-muted hover:border-line-strong hover:text-txt-primary'
                }`}
              >
                {item.label} <span className={active ? 'text-lime' : 'text-txt-faint'}>{counts[item.key]}</span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            className="px-3 py-2 text-[11px]"
            onClick={copyChecklist}
            icon={copied ? <IconCheck className="h-3.5 w-3.5" /> : undefined}
          >
            {copied ? 'Copied' : 'Copy checklist'}
          </Button>
          <Button
            variant="ghost"
            className="px-3 py-2 text-[11px]"
            onClick={downloadCsv}
            icon={<IconDownload className="h-3.5 w-3.5" />}
          >
            {downloaded ? 'Downloaded' : 'Download CSV'}
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-[900px]">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-brand-glow">
              Ranked 1 to {plan.items.length}
            </div>
            <h3 className="mt-1 font-display text-lg text-txt-primary">Top actions</h3>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-widest text-txt-faint">
            {visible.length} of {plan.items.length} shown
          </span>
        </div>
        <div className="space-y-3">
          {visible.length > 0 ? (
            visible.map((action, i) => (
              <ActionCard key={action.signalKey} action={action} index={i} onDrill={open} />
            ))
          ) : (
            <Panel className="p-4 text-[12px] text-txt-muted">No actions in this view.</Panel>
          )}
        </div>
      </div>

      <div className="mx-auto mt-6 max-w-[900px] overflow-hidden rounded-xl2 bg-brand-ink p-6 text-white">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div>
            <div className="font-mono text-[9px] uppercase tracking-widest text-lime">The next step</div>
            <h3 className="mt-2 font-display text-xl font-semibold text-white">Turn the report into a working session.</h3>
            <p className="mt-1 max-w-xl text-[12.5px] leading-relaxed text-white/70">
              Walk through the priorities, agree what to fix first, and decide where Sharpflow can help.
            </p>
          </div>
          <a
            href={CALENDLY}
            target="_blank"
            rel="noreferrer"
            className="rounded-full bg-lime px-5 py-3 font-mono text-[10px] uppercase tracking-widest text-brand-ink transition-transform hover:-translate-y-0.5"
          >
            Talk to Sharpflow -&gt;
          </a>
        </div>
      </div>
    </div>
  )
}
