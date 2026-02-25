'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  FiGrid, FiFileText, FiSettings, FiLayers, FiSend, FiCalendar,
  FiAlertTriangle, FiCheckCircle, FiGithub, FiTrendingUp,
  FiArrowRight, FiArrowLeft, FiSearch, FiMenu, FiX, FiActivity,
  FiMail, FiRefreshCw, FiEye, FiTrash2, FiChevronRight, FiStar,
  FiLoader, FiDatabase, FiBarChart2, FiZap, FiInfo, FiPlus, FiEdit2
} from 'react-icons/fi'

// ----- Constants -----
const ROADMAP_AGENT_ID = '699e67f2db6da1211a8efa54'
const EMAIL_AGENT_ID = '699e680a4fb440a07118c0c7'
const MEETING_AGENT_ID = '699e680bafdc74dd12d77cbd'

const THEME_VARS = {
  '--background': '160 35% 96%',
  '--foreground': '160 35% 8%',
  '--card': '160 30% 99%',
  '--card-foreground': '160 35% 8%',
  '--primary': '160 85% 35%',
  '--primary-foreground': '0 0% 100%',
  '--secondary': '160 30% 93%',
  '--secondary-foreground': '160 35% 15%',
  '--accent': '45 95% 50%',
  '--accent-foreground': '45 95% 15%',
  '--muted': '160 25% 90%',
  '--muted-foreground': '160 25% 40%',
  '--border': '160 28% 88%',
  '--destructive': '0 84% 60%',
  '--destructive-foreground': '0 0% 100%',
  '--ring': '160 85% 35%',
  '--radius': '0.875rem',
} as React.CSSProperties

// ----- Interfaces -----
interface GithubData {
  issues_count: number
  prs_count: number
  milestones_count: number
  summary: string
}

interface HubspotData {
  deals_count: number
  tickets_count: number
  feedback_count: number
  summary: string
}

interface FeatureProgress {
  feature: string
  status: string
  progress_pct: number
  owner: string
  notes: string
}

interface PipelineChange {
  item: string
  from_stage: string
  to_stage: string
  impact: string
}

interface Blocker {
  title: string
  severity: string
  description: string
  assigned_to: string
}

interface ReportData {
  report_title: string
  generated_at: string
  github_data: GithubData
  hubspot_data: HubspotData
  feature_progress: FeatureProgress[]
  pipeline_changes: PipelineChange[]
  blockers: Blocker[]
  highlights: string[]
  executive_summary: string
}

interface StoredReport {
  id: string
  date: string
  title: string
  status: 'Draft' | 'Sent' | 'Meeting Scheduled'
  data: ReportData
}

interface EmailRecord {
  id: string
  date: string
  recipients: string[]
  subject: string
  status: string
}

interface MeetingRecord {
  id: string
  date: string
  title: string
  attendees: string[]
  eventDate: string
  eventTime: string
}

interface EmailAccount {
  id: string
  email: string
  label: string
  isDefault: boolean
}

interface CalendarSource {
  id: string
  calendarId: string
  label: string
  color: string
  isEnabled: boolean
}

interface AppSettings {
  githubRepos: string
  hubspotPipelineId: string
  defaultRecipients: string
  emailSignature: string
  defaultCalendar: string
  defaultMeetingDuration: string
  bufferTime: string
  emailAccounts: EmailAccount[]
  calendarSources: CalendarSource[]
}

// ----- LocalStorage helpers -----
function loadFromLS<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function saveToLS(key: string, value: unknown) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch { /* ignore */ }
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 10) + Date.now().toString(36)
}

// ----- Sample Data -----
const SAMPLE_REPORTS: StoredReport[] = [
  {
    id: 'sample-1',
    date: '2026-02-24T10:30:00Z',
    title: 'Q1 2026 Roadmap Sync Report',
    status: 'Sent',
    data: {
      report_title: 'Q1 2026 Roadmap Sync Report',
      generated_at: '2026-02-24T10:30:00Z',
      github_data: { issues_count: 47, prs_count: 23, milestones_count: 5, summary: 'Active development on v3.2 release with 23 open PRs. Key milestones: API refactor (80%), Dashboard redesign (60%), Mobile SDK (40%).' },
      hubspot_data: { deals_count: 12, tickets_count: 34, feedback_count: 89, summary: '12 enterprise deals in pipeline totaling $1.2M ARR. 34 open support tickets, 89 feature requests aggregated from customer feedback.' },
      feature_progress: [
        { feature: 'API v3.2 Refactor', status: 'In Progress', progress_pct: 80, owner: 'Sarah Chen', notes: 'Breaking changes documented, migration guide in review' },
        { feature: 'Dashboard Redesign', status: 'In Progress', progress_pct: 60, owner: 'Mike Torres', notes: 'New analytics widgets completed, layout pending review' },
        { feature: 'Mobile SDK', status: 'Planning', progress_pct: 40, owner: 'Alex Kim', notes: 'iOS prototype ready, Android in design phase' },
        { feature: 'SSO Integration', status: 'Complete', progress_pct: 100, owner: 'Jordan Lee', notes: 'SAML and OIDC support shipped in v3.1.4' },
        { feature: 'Real-time Sync Engine', status: 'Blocked', progress_pct: 25, owner: 'Pat Nguyen', notes: 'Waiting on infrastructure upgrade approval' },
      ],
      pipeline_changes: [
        { item: 'Enterprise Analytics Suite', from_stage: 'Proposal', to_stage: 'Negotiation', impact: 'High - $400K ARR potential' },
        { item: 'SMB Self-Serve Plan', from_stage: 'Discovery', to_stage: 'Proposal', impact: 'Medium - recurring revenue model shift' },
        { item: 'Partner API Access', from_stage: 'Qualification', to_stage: 'Closed Won', impact: 'High - enables ecosystem growth' },
      ],
      blockers: [
        { title: 'Infrastructure Upgrade Pending', severity: 'High', description: 'Real-time sync requires upgraded Redis cluster. Budget approval pending from VP Engineering.', assigned_to: 'VP Engineering' },
        { title: 'Third-party API Rate Limits', severity: 'Medium', description: 'HubSpot API rate limits causing sync delays during peak hours.', assigned_to: 'Pat Nguyen' },
      ],
      highlights: [
        'SSO Integration shipped ahead of schedule with zero critical bugs',
        'API v3.2 refactor on track for March 15 release date',
        'Customer satisfaction score improved to 4.6/5.0',
        'Three new enterprise deals moved to negotiation stage',
        'Mobile SDK iOS prototype received positive internal feedback'
      ],
      executive_summary: 'Overall roadmap health is strong with 3 of 5 features on track. The Q1 release (v3.2) remains on schedule for March 15. Key risk: infrastructure upgrade blocker affecting the real-time sync engine. Pipeline shows healthy growth with $1.2M in active deals. Customer satisfaction trending positively at 4.6/5.0.'
    }
  },
  {
    id: 'sample-2',
    date: '2026-02-17T14:00:00Z',
    title: 'Sprint 14 Progress Report',
    status: 'Draft',
    data: {
      report_title: 'Sprint 14 Progress Report',
      generated_at: '2026-02-17T14:00:00Z',
      github_data: { issues_count: 32, prs_count: 18, milestones_count: 4, summary: 'Sprint velocity at 85% with 18 merged PRs. Bug backlog reduced by 15%.' },
      hubspot_data: { deals_count: 10, tickets_count: 28, feedback_count: 62, summary: '10 deals in pipeline. 28 tickets resolved this sprint. 62 new feature requests.' },
      feature_progress: [
        { feature: 'API v3.2 Refactor', status: 'In Progress', progress_pct: 65, owner: 'Sarah Chen', notes: 'Core endpoints migrated' },
        { feature: 'Dashboard Redesign', status: 'In Progress', progress_pct: 45, owner: 'Mike Torres', notes: 'Wireframes approved' },
      ],
      pipeline_changes: [
        { item: 'Enterprise Analytics Suite', from_stage: 'Discovery', to_stage: 'Proposal', impact: 'High - major enterprise target' },
      ],
      blockers: [
        { title: 'CI/CD Pipeline Flaky Tests', severity: 'Medium', description: 'Intermittent test failures blocking merge queue', assigned_to: 'DevOps Team' },
      ],
      highlights: ['Sprint velocity improved 12% over Sprint 13', 'Bug backlog at all-time low'],
      executive_summary: 'Sprint 14 shows continued momentum with improved velocity and reduced bug count.'
    }
  },
  {
    id: 'sample-3',
    date: '2026-02-10T09:15:00Z',
    title: 'Monthly Stakeholder Update - Feb 2026',
    status: 'Meeting Scheduled',
    data: {
      report_title: 'Monthly Stakeholder Update - Feb 2026',
      generated_at: '2026-02-10T09:15:00Z',
      github_data: { issues_count: 55, prs_count: 30, milestones_count: 6, summary: 'Productive month with 30 PRs merged across 6 milestones.' },
      hubspot_data: { deals_count: 15, tickets_count: 42, feedback_count: 110, summary: '15 active deals. 42 tickets. 110 feedback items collected.' },
      feature_progress: [
        { feature: 'SSO Integration', status: 'Complete', progress_pct: 100, owner: 'Jordan Lee', notes: 'Shipped successfully' },
      ],
      pipeline_changes: [],
      blockers: [],
      highlights: ['SSO shipped to all enterprise customers', 'Zero downtime deployment achieved'],
      executive_summary: 'February was a milestone month with SSO shipping to production. No active blockers.'
    }
  }
]

const SAMPLE_EMAILS: EmailRecord[] = [
  { id: 'se-1', date: '2026-02-24T11:00:00Z', recipients: ['cto@acme.com', 'pm-team@acme.com'], subject: 'Q1 2026 Roadmap Sync Report', status: 'Delivered' },
  { id: 'se-2', date: '2026-02-17T15:30:00Z', recipients: ['stakeholders@acme.com'], subject: 'Sprint 14 Progress Update', status: 'Delivered' },
]

const SAMPLE_MEETINGS: MeetingRecord[] = [
  { id: 'sm-1', date: '2026-02-25T10:00:00Z', title: 'Roadmap Review - Q1 Checkpoint', attendees: ['sarah@acme.com', 'mike@acme.com', 'cto@acme.com'], eventDate: '2026-02-28', eventTime: '10:00' },
]

const DEFAULT_SETTINGS: AppSettings = {
  githubRepos: 'acme/product-core, acme/mobile-sdk, acme/dashboard-ui',
  hubspotPipelineId: 'pipeline-prod-001',
  defaultRecipients: 'cto@acme.com, pm-team@acme.com',
  emailSignature: 'Best regards,\nProductSync Team',
  defaultCalendar: 'Product Team',
  defaultMeetingDuration: '60',
  bufferTime: '15',
  emailAccounts: [
    { id: 'ea-1', email: 'pm@acme.com', label: 'Primary Work', isDefault: true },
  ],
  calendarSources: [
    { id: 'cs-1', calendarId: 'primary', label: 'Product Team', color: '#059669', isEnabled: true },
  ],
}

// ----- Markdown renderer -----
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ----- StatusBadge -----
function StatusBadge({ status }: { status: string }) {
  const s = (status ?? '').toLowerCase()
  let extra = ''
  if (s === 'complete' || s === 'completed' || s === 'sent' || s === 'delivered') {
    extra = 'bg-emerald-100 text-emerald-700 border-emerald-200'
  } else if (s === 'in progress') {
    extra = 'bg-blue-100 text-blue-700 border-blue-200'
  } else if (s === 'blocked') {
    extra = 'bg-red-100 text-red-700 border-red-200'
  } else if (s === 'planning') {
    extra = 'bg-amber-100 text-amber-700 border-amber-200'
  } else if (s === 'draft') {
    extra = 'bg-gray-100 text-gray-600 border-gray-200'
  } else if (s === 'meeting scheduled') {
    extra = 'bg-purple-100 text-purple-700 border-purple-200'
  } else {
    extra = 'bg-gray-100 text-gray-600 border-gray-200'
  }
  return <Badge variant="outline" className={cn('text-xs font-medium', extra)}>{status}</Badge>
}

// ----- SeverityBadge -----
function SeverityBadge({ severity }: { severity: string }) {
  const s = (severity ?? '').toLowerCase()
  let extra = 'bg-gray-100 text-gray-600 border-gray-200'
  if (s === 'high' || s === 'critical') extra = 'bg-red-100 text-red-700 border-red-200'
  else if (s === 'medium') extra = 'bg-amber-100 text-amber-700 border-amber-200'
  else if (s === 'low') extra = 'bg-green-100 text-green-700 border-green-200'
  return <Badge variant="outline" className={cn('text-xs font-medium', extra)}>{severity}</Badge>
}

// ----- ProgressBar -----
function ProgressBarCustom({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(100, value ?? 0))
  return (
    <div className="w-full bg-[hsl(160,25%,90%)] rounded-full h-2.5 overflow-hidden">
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: pct >= 100 ? 'hsl(160,85%,35%)' : pct >= 50 ? 'hsl(160,70%,45%)' : 'hsl(45,95%,50%)' }} />
    </div>
  )
}

// ----- SummaryCard -----
function SummaryCard({ icon, title, value, subtitle }: { icon: React.ReactNode; title: string; value: string; subtitle?: string }) {
  return (
    <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem] shadow-sm hover:shadow-md transition-all duration-300">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[hsl(160,25%,40%)] tracking-wide uppercase">{title}</p>
            <p className="text-xl font-semibold text-[hsl(160,35%,8%)] tracking-tight">{value}</p>
            {subtitle && <p className="text-xs text-[hsl(160,25%,40%)]">{subtitle}</p>}
          </div>
          <div className="p-2.5 rounded-[0.7rem] bg-[hsl(160,85%,35%)]/10 text-[hsl(160,85%,35%)]">{icon}</div>
        </div>
      </CardContent>
    </Card>
  )
}

// ----- InlineMessage -----
function InlineMessage({ type, message, onDismiss }: { type: 'success' | 'error' | 'info'; message: string; onDismiss?: () => void }) {
  const colors = {
    success: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    error: 'bg-red-50 border-red-200 text-red-800',
    info: 'bg-blue-50 border-blue-200 text-blue-800',
  }
  const icons = {
    success: <FiCheckCircle className="w-4 h-4" />,
    error: <FiAlertTriangle className="w-4 h-4" />,
    info: <FiInfo className="w-4 h-4" />,
  }
  useEffect(() => {
    if (onDismiss) {
      const t = setTimeout(onDismiss, 5000)
      return () => clearTimeout(t)
    }
  }, [onDismiss])
  return (
    <div className={cn('flex items-center gap-2 px-4 py-3 rounded-[0.875rem] border text-sm', colors[type])}>
      {icons[type]}
      <span className="flex-1">{message}</span>
      {onDismiss && <button onClick={onDismiss} className="hover:opacity-70"><FiX className="w-4 h-4" /></button>}
    </div>
  )
}

// ----- Spinner -----
function Spinner({ text }: { text?: string }) {
  return (
    <div className="flex items-center gap-3 text-[hsl(160,85%,35%)]">
      <FiLoader className="w-5 h-5 animate-spin" />
      {text && <span className="text-sm font-medium text-[hsl(160,25%,40%)]">{text}</span>}
    </div>
  )
}

// ----- Agent Info -----
function AgentInfoPanel({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: ROADMAP_AGENT_ID, name: 'Roadmap Coordinator', purpose: 'Orchestrates data collection and report generation', icon: <FiLayers className="w-3.5 h-3.5" /> },
    { id: EMAIL_AGENT_ID, name: 'Email Update Agent', purpose: 'Sends stakeholder emails via Gmail', icon: <FiMail className="w-3.5 h-3.5" /> },
    { id: MEETING_AGENT_ID, name: 'Meeting Scheduler', purpose: 'Schedules review meetings via Google Calendar', icon: <FiCalendar className="w-3.5 h-3.5" /> },
  ]
  return (
    <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
      <CardHeader className="pb-2 pt-4 px-4">
        <CardTitle className="text-sm font-semibold flex items-center gap-2 text-[hsl(160,35%,8%)]">
          <FiActivity className="w-4 h-4 text-[hsl(160,85%,35%)]" />
          Connected Agents
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4 pt-0 space-y-2">
        {agents.map((a) => (
          <div key={a.id} className={cn('flex items-center gap-2.5 p-2 rounded-lg transition-colors', activeAgentId === a.id ? 'bg-[hsl(160,85%,35%)]/10' : '')}>
            <div className={cn('w-2 h-2 rounded-full', activeAgentId === a.id ? 'bg-[hsl(160,85%,35%)] animate-pulse' : 'bg-[hsl(160,25%,90%)]')} />
            <div className="text-[hsl(160,85%,35%)]">{a.icon}</div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-[hsl(160,35%,8%)] truncate">{a.name}</p>
              <p className="text-[10px] text-[hsl(160,25%,40%)] truncate">{a.purpose}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

// ----- Sidebar -----
type ViewType = 'dashboard' | 'report-review' | 'history' | 'settings'

function Sidebar({ view, setView, mobileOpen, setMobileOpen }: {
  view: ViewType; setView: (v: ViewType) => void; mobileOpen: boolean; setMobileOpen: (v: boolean) => void
}) {
  const navItems: { key: ViewType; label: string; icon: React.ReactNode }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: <FiGrid className="w-4.5 h-4.5" /> },
    { key: 'history', label: 'Reports', icon: <FiFileText className="w-4.5 h-4.5" /> },
    { key: 'settings', label: 'Settings', icon: <FiSettings className="w-4.5 h-4.5" /> },
  ]
  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="p-5 flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-[0.7rem] bg-[hsl(160,85%,35%)] flex items-center justify-center text-white">
          <FiLayers className="w-5 h-5" />
        </div>
        <span className="text-lg font-semibold tracking-tight text-[hsl(160,35%,8%)]">ProductSync</span>
      </div>
      <Separator className="bg-[hsl(160,28%,88%)]" />
      <nav className="flex-1 p-3 space-y-1">
        {navItems.map((item) => (
          <button
            key={item.key}
            onClick={() => { setView(item.key); setMobileOpen(false) }}
            className={cn(
              'w-full flex items-center gap-3 px-3.5 py-2.5 rounded-[0.7rem] text-sm font-medium transition-all duration-200',
              view === item.key
                ? 'bg-[hsl(160,85%,35%)] text-white shadow-md shadow-[hsl(160,85%,35%)]/20'
                : 'text-[hsl(160,25%,40%)] hover:bg-[hsl(160,30%,93%)] hover:text-[hsl(160,35%,8%)]'
            )}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>
      <div className="p-3">
        <AgentInfoPanel activeAgentId={null} />
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-[260px] flex-shrink-0 flex-col bg-white/75 backdrop-blur-[16px] border-r border-white/[0.18] h-screen sticky top-0">
        {sidebarContent}
      </aside>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-[280px] bg-white/95 backdrop-blur-[16px] shadow-2xl">
            <div className="flex justify-end p-3">
              <button onClick={() => setMobileOpen(false)} className="p-2 hover:bg-[hsl(160,30%,93%)] rounded-lg"><FiX className="w-5 h-5" /></button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  )
}

// ----- Dashboard View -----
function DashboardView({
  reports, emailHistory, meetingHistory, onGenerateReport, generating, activeAgentId,
  showSample, onViewReport
}: {
  reports: StoredReport[]; emailHistory: EmailRecord[]; meetingHistory: MeetingRecord[];
  onGenerateReport: () => void; generating: boolean; activeAgentId: string | null;
  showSample: boolean; onViewReport: (r: StoredReport) => void
}) {
  const displayReports = showSample && reports.length === 0 ? SAMPLE_REPORTS : reports
  const displayEmails = showSample && emailHistory.length === 0 ? SAMPLE_EMAILS : emailHistory
  const displayMeetings = showSample && meetingHistory.length === 0 ? SAMPLE_MEETINGS : meetingHistory

  const lastReport = displayReports.length > 0 ? displayReports[0] : null
  const featuresTracked = lastReport ? (Array.isArray(lastReport.data?.feature_progress) ? lastReport.data.feature_progress.length : 0) : 0
  const nextMeeting = displayMeetings.length > 0 ? displayMeetings[0] : null

  const formatDate = (d: string) => {
    try { return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) } catch { return d }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[hsl(160,35%,8%)]">Dashboard</h1>
          <p className="text-sm text-[hsl(160,25%,40%)] mt-1">Product roadmap overview and quick actions</p>
        </div>
        <Button
          onClick={onGenerateReport}
          disabled={generating}
          className="bg-[hsl(160,85%,35%)] hover:bg-[hsl(160,85%,30%)] text-white rounded-[0.875rem] shadow-md shadow-[hsl(160,85%,35%)]/20 px-5"
        >
          {generating ? <Spinner text="Generating..." /> : <><FiRefreshCw className="w-4 h-4 mr-2" /> Generate Roadmap Report</>}
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard icon={<FiFileText className="w-5 h-5" />} title="Last Report" value={lastReport ? formatDate(lastReport.date) : 'No reports yet'} subtitle={lastReport?.title} />
        <SummaryCard icon={<FiTrendingUp className="w-5 h-5" />} title="Features Tracked" value={String(featuresTracked)} subtitle="From latest report" />
        <SummaryCard icon={<FiMail className="w-5 h-5" />} title="Emails Sent" value={String(displayEmails.length)} subtitle="Total stakeholder updates" />
        <SummaryCard icon={<FiCalendar className="w-5 h-5" />} title="Next Meeting" value={nextMeeting ? formatDate(nextMeeting.eventDate) : 'None scheduled'} subtitle={nextMeeting?.title} />
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Reports */}
        <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-[hsl(160,35%,8%)] flex items-center gap-2">
              <FiFileText className="w-4 h-4 text-[hsl(160,85%,35%)]" />
              Recent Reports
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {displayReports.length === 0 ? (
              <div className="text-center py-8">
                <FiFileText className="w-10 h-10 mx-auto text-[hsl(160,25%,90%)] mb-3" />
                <p className="text-sm text-[hsl(160,25%,40%)]">No reports generated yet</p>
                <p className="text-xs text-[hsl(160,25%,40%)] mt-1">Click "Generate Roadmap Report" to get started</p>
              </div>
            ) : (
              <ScrollArea className="h-[260px]">
                <div className="space-y-2 pr-3">
                  {displayReports.slice(0, 5).map((r) => (
                    <button
                      key={r.id}
                      onClick={() => onViewReport(r)}
                      className="w-full flex items-center justify-between p-3 rounded-[0.7rem] hover:bg-[hsl(160,30%,93%)] transition-colors text-left group"
                    >
                      <div className="flex-1 min-w-0 mr-3">
                        <p className="text-sm font-medium text-[hsl(160,35%,8%)] truncate">{r.title}</p>
                        <p className="text-xs text-[hsl(160,25%,40%)] mt-0.5">{formatDate(r.date)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={r.status} />
                        <FiChevronRight className="w-4 h-4 text-[hsl(160,25%,90%)] group-hover:text-[hsl(160,85%,35%)] transition-colors" />
                      </div>
                    </button>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        {/* Activity Timeline */}
        <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-[hsl(160,35%,8%)] flex items-center gap-2">
              <FiActivity className="w-4 h-4 text-[hsl(160,85%,35%)]" />
              Activity Timeline
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {!showSample && displayReports.length === 0 ? (
              <div className="text-center py-8">
                <FiActivity className="w-10 h-10 mx-auto text-[hsl(160,25%,90%)] mb-3" />
                <p className="text-sm text-[hsl(160,25%,40%)]">No activity yet</p>
                <p className="text-xs text-[hsl(160,25%,40%)] mt-1">Generate a report to see activity</p>
              </div>
            ) : (
              <ScrollArea className="h-[260px]">
                <div className="space-y-3 pr-3">
                  {displayReports.slice(0, 3).map((r, idx) => (
                    <div key={r.id} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <div className="w-8 h-8 rounded-full bg-[hsl(160,85%,35%)]/10 flex items-center justify-center text-[hsl(160,85%,35%)]">
                          <FiFileText className="w-3.5 h-3.5" />
                        </div>
                        {idx < 2 && <div className="w-px flex-1 bg-[hsl(160,28%,88%)] mt-1" />}
                      </div>
                      <div className="pb-3 flex-1">
                        <p className="text-sm font-medium text-[hsl(160,35%,8%)]">Report Generated</p>
                        <p className="text-xs text-[hsl(160,25%,40%)] truncate">{r.title}</p>
                        <p className="text-xs text-[hsl(160,25%,40%)] mt-1">{formatDate(r.date)}</p>
                      </div>
                    </div>
                  ))}
                  {displayEmails.slice(0, 2).map((e) => (
                    <div key={e.id} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-500">
                          <FiMail className="w-3.5 h-3.5" />
                        </div>
                      </div>
                      <div className="pb-3 flex-1">
                        <p className="text-sm font-medium text-[hsl(160,35%,8%)]">Email Sent</p>
                        <p className="text-xs text-[hsl(160,25%,40%)] truncate">{e.subject}</p>
                        <p className="text-xs text-[hsl(160,25%,40%)] mt-1">{formatDate(e.date)}</p>
                      </div>
                    </div>
                  ))}
                  {displayMeetings.slice(0, 1).map((m) => (
                    <div key={m.id} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <div className="w-8 h-8 rounded-full bg-purple-50 flex items-center justify-center text-purple-500">
                          <FiCalendar className="w-3.5 h-3.5" />
                        </div>
                      </div>
                      <div className="pb-3 flex-1">
                        <p className="text-sm font-medium text-[hsl(160,35%,8%)]">Meeting Scheduled</p>
                        <p className="text-xs text-[hsl(160,25%,40%)] truncate">{m.title}</p>
                        <p className="text-xs text-[hsl(160,25%,40%)] mt-1">{formatDate(m.eventDate)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ----- Report Review View -----
function ReportReviewView({
  report, onBack, onSendEmail, onScheduleMeeting,
  sendingEmail, schedulingMeeting, emailFeedback, meetingFeedback,
  activeAgentId, settings, clearEmailFeedback, clearMeetingFeedback
}: {
  report: StoredReport; onBack: () => void; onSendEmail: (recipients: string, subject: string, body: string, senderAccount?: string) => void;
  onScheduleMeeting: (attendees: string, title: string, date: string, time: string, duration: string, agenda: string, calendarSource?: string) => void;
  sendingEmail: boolean; schedulingMeeting: boolean;
  emailFeedback: { type: 'success' | 'error'; message: string } | null;
  meetingFeedback: { type: 'success' | 'error'; message: string } | null;
  activeAgentId: string | null; settings: AppSettings;
  clearEmailFeedback: () => void; clearMeetingFeedback: () => void;
}) {
  const data = report.data
  const features = Array.isArray(data?.feature_progress) ? data.feature_progress : []
  const pipelineChanges = Array.isArray(data?.pipeline_changes) ? data.pipeline_changes : []
  const blockers = Array.isArray(data?.blockers) ? data.blockers : []
  const highlights = Array.isArray(data?.highlights) ? data.highlights : []
  const emailAccounts = Array.isArray(settings?.emailAccounts) ? settings.emailAccounts : []
  const calendarSources = Array.isArray(settings?.calendarSources) ? settings.calendarSources.filter(c => c.isEnabled) : []
  const defaultEmailAccount = emailAccounts.find(a => a.isDefault)

  const [emailForm, setEmailForm] = useState({
    recipients: settings?.defaultRecipients ?? '',
    subject: `Roadmap Update: ${data?.report_title ?? 'Report'}`,
    body: `${data?.executive_summary ?? ''}\n\nKey Highlights:\n${highlights.map((h) => `- ${h}`).join('\n')}\n\n${settings?.emailSignature ?? ''}`,
    senderAccount: defaultEmailAccount?.email ?? '',
  })
  const [meetingForm, setMeetingForm] = useState({
    attendees: settings?.defaultRecipients ?? '',
    title: `Review: ${data?.report_title ?? 'Roadmap'}`,
    date: '',
    time: '10:00',
    duration: settings?.defaultMeetingDuration ?? '60',
    agenda: `Agenda:\n1. Review ${data?.report_title ?? 'report'}\n2. Discuss feature progress\n3. Address blockers\n4. Next steps`,
    calendarSource: calendarSources.length > 0 ? calendarSources[0].label : (settings?.defaultCalendar ?? ''),
  })

  const formatDate = (d: string) => {
    try { return new Date(d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) } catch { return d }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={onBack} className="rounded-[0.7rem] border-[hsl(160,28%,88%)]">
            <FiArrowLeft className="w-4 h-4 mr-1.5" /> Back
          </Button>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[hsl(160,35%,8%)]">{data?.report_title ?? 'Report'}</h1>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs text-[hsl(160,25%,40%)]">{formatDate(data?.generated_at ?? report.date)}</span>
              <Badge variant="outline" className="text-[10px] bg-[hsl(160,85%,35%)]/10 text-[hsl(160,85%,35%)] border-[hsl(160,85%,35%)]/30"><FiGithub className="w-2.5 h-2.5 mr-1" />GitHub</Badge>
              <Badge variant="outline" className="text-[10px] bg-[hsl(45,95%,50%)]/10 text-[hsl(45,80%,35%)] border-[hsl(45,95%,50%)]/30"><FiDatabase className="w-2.5 h-2.5 mr-1" />HubSpot</Badge>
            </div>
          </div>
        </div>
        <StatusBadge status={report.status} />
      </div>

      {/* Executive Summary */}
      <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2 text-[hsl(160,35%,8%)]">
            <FiStar className="w-4 h-4 text-[hsl(45,95%,50%)]" />
            Executive Summary
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {renderMarkdown(data?.executive_summary ?? '')}
        </CardContent>
      </Card>

      {/* Feature Progress */}
      <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2 text-[hsl(160,35%,8%)]">
            <FiTrendingUp className="w-4 h-4 text-[hsl(160,85%,35%)]" />
            Feature Progress
            <Badge variant="outline" className="ml-auto text-xs bg-[hsl(160,30%,93%)] border-[hsl(160,28%,88%)]">{features.length} features</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {features.length === 0 ? (
            <p className="text-sm text-[hsl(160,25%,40%)] py-4">No feature progress data available</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-[hsl(160,28%,88%)]">
                    <TableHead className="text-xs text-[hsl(160,25%,40%)] font-medium">Feature</TableHead>
                    <TableHead className="text-xs text-[hsl(160,25%,40%)] font-medium">Status</TableHead>
                    <TableHead className="text-xs text-[hsl(160,25%,40%)] font-medium w-[140px]">Progress</TableHead>
                    <TableHead className="text-xs text-[hsl(160,25%,40%)] font-medium">Owner</TableHead>
                    <TableHead className="text-xs text-[hsl(160,25%,40%)] font-medium">Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {features.map((f, i) => (
                    <TableRow key={i} className="border-[hsl(160,28%,88%)]">
                      <TableCell className="text-sm font-medium text-[hsl(160,35%,8%)]">{f?.feature ?? ''}</TableCell>
                      <TableCell><StatusBadge status={f?.status ?? 'Unknown'} /></TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <ProgressBarCustom value={f?.progress_pct ?? 0} />
                          <span className="text-xs text-[hsl(160,25%,40%)] w-8 text-right">{f?.progress_pct ?? 0}%</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-[hsl(160,25%,40%)]">{f?.owner ?? ''}</TableCell>
                      <TableCell className="text-sm text-[hsl(160,25%,40%)] max-w-[200px] truncate">{f?.notes ?? ''}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pipeline Changes & Blockers row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pipeline Changes */}
        <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-[hsl(160,35%,8%)]">
              <FiBarChart2 className="w-4 h-4 text-[hsl(160,85%,35%)]" />
              Pipeline Changes
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 space-y-3">
            {pipelineChanges.length === 0 ? (
              <p className="text-sm text-[hsl(160,25%,40%)] py-4">No pipeline changes</p>
            ) : pipelineChanges.map((pc, i) => (
              <div key={i} className="p-3 rounded-[0.7rem] bg-[hsl(160,30%,93%)]/50 border border-[hsl(160,28%,88%)] space-y-2">
                <p className="text-sm font-medium text-[hsl(160,35%,8%)]">{pc?.item ?? ''}</p>
                <div className="flex items-center gap-2 text-xs">
                  <Badge variant="outline" className="bg-gray-50 border-gray-200 text-gray-600">{pc?.from_stage ?? ''}</Badge>
                  <FiArrowRight className="w-3 h-3 text-[hsl(160,85%,35%)]" />
                  <Badge variant="outline" className="bg-emerald-50 border-emerald-200 text-emerald-700">{pc?.to_stage ?? ''}</Badge>
                </div>
                <p className="text-xs text-[hsl(160,25%,40%)]">{pc?.impact ?? ''}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Blockers */}
        <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-[hsl(160,35%,8%)]">
              <FiAlertTriangle className="w-4 h-4 text-[hsl(0,84%,60%)]" />
              Blockers
              {blockers.length > 0 && <Badge variant="outline" className="ml-auto bg-red-50 text-red-600 border-red-200 text-xs">{blockers.length}</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 space-y-3">
            {blockers.length === 0 ? (
              <div className="text-center py-4">
                <FiCheckCircle className="w-8 h-8 mx-auto text-[hsl(160,85%,35%)] mb-2" />
                <p className="text-sm text-[hsl(160,25%,40%)]">No active blockers</p>
              </div>
            ) : blockers.map((b, i) => (
              <div key={i} className="p-3 rounded-[0.7rem] bg-red-50/50 border border-red-100 space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-[hsl(160,35%,8%)]">{b?.title ?? ''}</p>
                  <SeverityBadge severity={b?.severity ?? 'Unknown'} />
                </div>
                <p className="text-xs text-[hsl(160,25%,40%)]">{b?.description ?? ''}</p>
                <p className="text-xs text-[hsl(160,25%,40%)]"><span className="font-medium">Assigned to:</span> {b?.assigned_to ?? 'Unassigned'}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Highlights */}
      <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold flex items-center gap-2 text-[hsl(160,35%,8%)]">
            <FiZap className="w-4 h-4 text-[hsl(45,95%,50%)]" />
            Key Highlights
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {highlights.length === 0 ? (
            <p className="text-sm text-[hsl(160,25%,40%)] py-4">No highlights available</p>
          ) : (
            <ul className="space-y-2">
              {highlights.map((h, i) => (
                <li key={i} className="flex items-start gap-2">
                  <FiCheckCircle className="w-4 h-4 text-[hsl(160,85%,35%)] mt-0.5 flex-shrink-0" />
                  <span className="text-sm text-[hsl(160,35%,8%)]">{h ?? ''}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Data Source Summary Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* GitHub Data */}
        <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-[hsl(160,35%,8%)]">
              <FiGithub className="w-4 h-4" />
              GitHub Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="text-center p-2 rounded-lg bg-[hsl(160,30%,93%)]/60">
                <p className="text-lg font-semibold text-[hsl(160,35%,8%)]">{data?.github_data?.issues_count ?? 0}</p>
                <p className="text-[10px] text-[hsl(160,25%,40%)] uppercase tracking-wider">Issues</p>
              </div>
              <div className="text-center p-2 rounded-lg bg-[hsl(160,30%,93%)]/60">
                <p className="text-lg font-semibold text-[hsl(160,35%,8%)]">{data?.github_data?.prs_count ?? 0}</p>
                <p className="text-[10px] text-[hsl(160,25%,40%)] uppercase tracking-wider">PRs</p>
              </div>
              <div className="text-center p-2 rounded-lg bg-[hsl(160,30%,93%)]/60">
                <p className="text-lg font-semibold text-[hsl(160,35%,8%)]">{data?.github_data?.milestones_count ?? 0}</p>
                <p className="text-[10px] text-[hsl(160,25%,40%)] uppercase tracking-wider">Milestones</p>
              </div>
            </div>
            {renderMarkdown(data?.github_data?.summary ?? '')}
          </CardContent>
        </Card>

        {/* HubSpot Data */}
        <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-[hsl(160,35%,8%)]">
              <FiDatabase className="w-4 h-4 text-[hsl(45,80%,35%)]" />
              HubSpot Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="text-center p-2 rounded-lg bg-[hsl(45,95%,50%)]/10">
                <p className="text-lg font-semibold text-[hsl(160,35%,8%)]">{data?.hubspot_data?.deals_count ?? 0}</p>
                <p className="text-[10px] text-[hsl(160,25%,40%)] uppercase tracking-wider">Deals</p>
              </div>
              <div className="text-center p-2 rounded-lg bg-[hsl(45,95%,50%)]/10">
                <p className="text-lg font-semibold text-[hsl(160,35%,8%)]">{data?.hubspot_data?.tickets_count ?? 0}</p>
                <p className="text-[10px] text-[hsl(160,25%,40%)] uppercase tracking-wider">Tickets</p>
              </div>
              <div className="text-center p-2 rounded-lg bg-[hsl(45,95%,50%)]/10">
                <p className="text-lg font-semibold text-[hsl(160,35%,8%)]">{data?.hubspot_data?.feedback_count ?? 0}</p>
                <p className="text-[10px] text-[hsl(160,25%,40%)] uppercase tracking-wider">Feedback</p>
              </div>
            </div>
            {renderMarkdown(data?.hubspot_data?.summary ?? '')}
          </CardContent>
        </Card>
      </div>

      {/* Action Forms: Email + Meeting */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Email Form */}
        <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-[hsl(160,35%,8%)]">
              <FiMail className="w-4 h-4 text-[hsl(160,85%,35%)]" />
              Send Stakeholder Update
            </CardTitle>
            <CardDescription className="text-xs text-[hsl(160,25%,40%)]">Send this report via email to stakeholders</CardDescription>
          </CardHeader>
          <CardContent className="pt-0 space-y-3">
            {emailFeedback && (
              <InlineMessage type={emailFeedback.type} message={emailFeedback.message} onDismiss={clearEmailFeedback} />
            )}
            {emailAccounts.length > 1 && (
              <div>
                <Label className="text-xs font-medium text-[hsl(160,25%,40%)]">Send From</Label>
                <Select value={emailForm.senderAccount} onValueChange={(val) => setEmailForm(prev => ({ ...prev, senderAccount: val }))}>
                  <SelectTrigger className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm">
                    <SelectValue placeholder="Select email account" />
                  </SelectTrigger>
                  <SelectContent>
                    {emailAccounts.map(a => (
                      <SelectItem key={a.id} value={a.email}>
                        <div className="flex items-center gap-2">
                          <FiMail className="w-3 h-3 text-[hsl(160,85%,35%)]" />
                          <span>{a.email}</span>
                          {a.isDefault && <Badge variant="outline" className="text-[9px] py-0 px-1 bg-[hsl(160,85%,35%)]/10 text-[hsl(160,85%,35%)] border-[hsl(160,85%,35%)]/30">Default</Badge>}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {emailAccounts.length === 1 && (
              <div className="flex items-center gap-2 p-2 rounded-[0.7rem] bg-[hsl(160,30%,93%)]/50 border border-[hsl(160,28%,88%)]">
                <FiMail className="w-3.5 h-3.5 text-[hsl(160,85%,35%)]" />
                <span className="text-xs text-[hsl(160,35%,8%)]">Sending from: <span className="font-medium">{emailAccounts[0].email}</span></span>
              </div>
            )}
            <div>
              <Label className="text-xs font-medium text-[hsl(160,25%,40%)]">Recipient Emails *</Label>
              <Input
                placeholder="cto@acme.com, pm@acme.com"
                value={emailForm.recipients}
                onChange={(e) => setEmailForm(prev => ({ ...prev, recipients: e.target.value }))}
                className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm"
              />
              <p className="text-[10px] text-[hsl(160,25%,40%)] mt-1">Comma-separated email addresses</p>
            </div>
            <div>
              <Label className="text-xs font-medium text-[hsl(160,25%,40%)]">Subject *</Label>
              <Input
                placeholder="Roadmap Update"
                value={emailForm.subject}
                onChange={(e) => setEmailForm(prev => ({ ...prev, subject: e.target.value }))}
                className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm"
              />
            </div>
            <div>
              <Label className="text-xs font-medium text-[hsl(160,25%,40%)]">Body *</Label>
              <Textarea
                placeholder="Email body..."
                value={emailForm.body}
                onChange={(e) => setEmailForm(prev => ({ ...prev, body: e.target.value }))}
                rows={6}
                className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm"
              />
            </div>
            <Button
              onClick={() => onSendEmail(emailForm.recipients, emailForm.subject, emailForm.body, emailForm.senderAccount)}
              disabled={sendingEmail || !emailForm.recipients.trim() || !emailForm.subject.trim() || !emailForm.body.trim()}
              className="w-full bg-[hsl(160,85%,35%)] hover:bg-[hsl(160,85%,30%)] text-white rounded-[0.875rem]"
            >
              {sendingEmail ? <Spinner text="Sending..." /> : <><FiSend className="w-4 h-4 mr-2" /> Send Stakeholder Update</>}
            </Button>
          </CardContent>
        </Card>

        {/* Meeting Form */}
        <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-[hsl(160,35%,8%)]">
              <FiCalendar className="w-4 h-4 text-[hsl(160,85%,35%)]" />
              Schedule Review Meeting
            </CardTitle>
            <CardDescription className="text-xs text-[hsl(160,25%,40%)]">Book a calendar event to review this report</CardDescription>
          </CardHeader>
          <CardContent className="pt-0 space-y-3">
            {meetingFeedback && (
              <InlineMessage type={meetingFeedback.type} message={meetingFeedback.message} onDismiss={clearMeetingFeedback} />
            )}
            {calendarSources.length > 1 && (
              <div>
                <Label className="text-xs font-medium text-[hsl(160,25%,40%)]">Calendar</Label>
                <Select value={meetingForm.calendarSource} onValueChange={(val) => setMeetingForm(prev => ({ ...prev, calendarSource: val }))}>
                  <SelectTrigger className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm">
                    <SelectValue placeholder="Select calendar" />
                  </SelectTrigger>
                  <SelectContent>
                    {calendarSources.map(c => (
                      <SelectItem key={c.id} value={c.label}>
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: c.color }} />
                          <span>{c.label}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {calendarSources.length === 1 && (
              <div className="flex items-center gap-2 p-2 rounded-[0.7rem] bg-[hsl(160,30%,93%)]/50 border border-[hsl(160,28%,88%)]">
                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: calendarSources[0].color }} />
                <span className="text-xs text-[hsl(160,35%,8%)]">Calendar: <span className="font-medium">{calendarSources[0].label}</span></span>
              </div>
            )}
            <div>
              <Label className="text-xs font-medium text-[hsl(160,25%,40%)]">Attendee Emails *</Label>
              <Input
                placeholder="cto@acme.com, pm@acme.com"
                value={meetingForm.attendees}
                onChange={(e) => setMeetingForm(prev => ({ ...prev, attendees: e.target.value }))}
                className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm"
              />
            </div>
            <div>
              <Label className="text-xs font-medium text-[hsl(160,25%,40%)]">Meeting Title *</Label>
              <Input
                placeholder="Roadmap Review"
                value={meetingForm.title}
                onChange={(e) => setMeetingForm(prev => ({ ...prev, title: e.target.value }))}
                className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-medium text-[hsl(160,25%,40%)]">Date *</Label>
                <Input
                  type="date"
                  value={meetingForm.date}
                  onChange={(e) => setMeetingForm(prev => ({ ...prev, date: e.target.value }))}
                  className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm"
                />
              </div>
              <div>
                <Label className="text-xs font-medium text-[hsl(160,25%,40%)]">Time *</Label>
                <Input
                  type="time"
                  value={meetingForm.time}
                  onChange={(e) => setMeetingForm(prev => ({ ...prev, time: e.target.value }))}
                  className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm"
                />
              </div>
            </div>
            <div>
              <Label className="text-xs font-medium text-[hsl(160,25%,40%)]">Duration</Label>
              <Select value={meetingForm.duration} onValueChange={(val) => setMeetingForm(prev => ({ ...prev, duration: val }))}>
                <SelectTrigger className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm">
                  <SelectValue placeholder="Duration" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="30">30 minutes</SelectItem>
                  <SelectItem value="45">45 minutes</SelectItem>
                  <SelectItem value="60">60 minutes</SelectItem>
                  <SelectItem value="90">90 minutes</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-medium text-[hsl(160,25%,40%)]">Agenda</Label>
              <Textarea
                placeholder="Meeting agenda..."
                value={meetingForm.agenda}
                onChange={(e) => setMeetingForm(prev => ({ ...prev, agenda: e.target.value }))}
                rows={4}
                className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm"
              />
            </div>
            <Button
              onClick={() => onScheduleMeeting(meetingForm.attendees, meetingForm.title, meetingForm.date, meetingForm.time, meetingForm.duration, meetingForm.agenda, meetingForm.calendarSource)}
              disabled={schedulingMeeting || !meetingForm.attendees.trim() || !meetingForm.title.trim() || !meetingForm.date}
              className="w-full bg-[hsl(160,85%,35%)] hover:bg-[hsl(160,85%,30%)] text-white rounded-[0.875rem]"
            >
              {schedulingMeeting ? <Spinner text="Scheduling..." /> : <><FiCalendar className="w-4 h-4 mr-2" /> Schedule Review Meeting</>}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ----- Report History View -----
function ReportHistoryView({
  reports, showSample, onViewReport, onDeleteReport
}: {
  reports: StoredReport[]; showSample: boolean; onViewReport: (r: StoredReport) => void; onDeleteReport: (id: string) => void
}) {
  const displayReports = showSample && reports.length === 0 ? SAMPLE_REPORTS : reports
  const [searchTerm, setSearchTerm] = useState('')

  const filteredReports = useMemo(() => {
    if (!searchTerm.trim()) return displayReports
    const term = searchTerm.toLowerCase()
    return displayReports.filter((r) =>
      (r.title ?? '').toLowerCase().includes(term) || (r.date ?? '').includes(term)
    )
  }, [displayReports, searchTerm])

  const formatDate = (d: string) => {
    try { return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) } catch { return d }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[hsl(160,35%,8%)]">Report History</h1>
        <p className="text-sm text-[hsl(160,25%,40%)] mt-1">View and manage all generated roadmap reports</p>
      </div>

      <div className="relative">
        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(160,25%,40%)]" />
        <Input
          placeholder="Search by title or date..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10 rounded-[0.875rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm"
        />
      </div>

      <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
        <CardContent className="p-0">
          {filteredReports.length === 0 ? (
            <div className="text-center py-12">
              <FiFileText className="w-12 h-12 mx-auto text-[hsl(160,25%,90%)] mb-3" />
              <p className="text-sm text-[hsl(160,25%,40%)]">{searchTerm ? 'No reports match your search' : 'No reports generated yet'}</p>
              <p className="text-xs text-[hsl(160,25%,40%)] mt-1">Generate your first report from the Dashboard</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-[hsl(160,28%,88%)]">
                    <TableHead className="text-xs text-[hsl(160,25%,40%)] font-medium">Date</TableHead>
                    <TableHead className="text-xs text-[hsl(160,25%,40%)] font-medium">Title</TableHead>
                    <TableHead className="text-xs text-[hsl(160,25%,40%)] font-medium">Status</TableHead>
                    <TableHead className="text-xs text-[hsl(160,25%,40%)] font-medium text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredReports.map((r) => (
                    <TableRow key={r.id} className="border-[hsl(160,28%,88%)] hover:bg-[hsl(160,30%,93%)]/30">
                      <TableCell className="text-sm text-[hsl(160,25%,40%)]">{formatDate(r.date)}</TableCell>
                      <TableCell className="text-sm font-medium text-[hsl(160,35%,8%)]">{r.title}</TableCell>
                      <TableCell><StatusBadge status={r.status} /></TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="ghost" size="sm" onClick={() => onViewReport(r)} className="text-[hsl(160,85%,35%)] hover:bg-[hsl(160,30%,93%)]">
                            <FiEye className="w-4 h-4 mr-1" /> View
                          </Button>
                          {!r.id.startsWith('sample') && (
                            <Button variant="ghost" size="sm" onClick={() => onDeleteReport(r.id)} className="text-[hsl(0,84%,60%)] hover:bg-red-50">
                              <FiTrash2 className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ----- Settings View -----
const CALENDAR_COLORS = ['#059669', '#2563eb', '#7c3aed', '#dc2626', '#d97706', '#0891b2', '#be185d', '#4f46e5']

function SettingsView({ settings, onSave }: { settings: AppSettings; onSave: (s: AppSettings) => void }) {
  const [form, setForm] = useState<AppSettings>({
    ...settings,
    emailAccounts: Array.isArray(settings.emailAccounts) ? settings.emailAccounts : [],
    calendarSources: Array.isArray(settings.calendarSources) ? settings.calendarSources : [],
  })
  const [saved, setSaved] = useState(false)
  const [newEmailForm, setNewEmailForm] = useState({ email: '', label: '' })
  const [showNewEmail, setShowNewEmail] = useState(false)
  const [editingEmailId, setEditingEmailId] = useState<string | null>(null)
  const [editEmailForm, setEditEmailForm] = useState({ email: '', label: '' })
  const [newCalForm, setNewCalForm] = useState({ calendarId: '', label: '', color: '#059669' })
  const [showNewCal, setShowNewCal] = useState(false)
  const [editingCalId, setEditingCalId] = useState<string | null>(null)
  const [editCalForm, setEditCalForm] = useState({ calendarId: '', label: '', color: '#059669' })

  const handleSave = () => {
    onSave(form)
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  // Email Account Handlers
  const addEmailAccount = () => {
    if (!newEmailForm.email.trim()) return
    const newAccount: EmailAccount = {
      id: `ea-${generateId()}`,
      email: newEmailForm.email.trim(),
      label: newEmailForm.label.trim() || newEmailForm.email.trim(),
      isDefault: (Array.isArray(form.emailAccounts) ? form.emailAccounts : []).length === 0,
    }
    setForm(prev => ({ ...prev, emailAccounts: [...(Array.isArray(prev.emailAccounts) ? prev.emailAccounts : []), newAccount] }))
    setNewEmailForm({ email: '', label: '' })
    setShowNewEmail(false)
  }

  const removeEmailAccount = (id: string) => {
    setForm(prev => {
      const accounts = (Array.isArray(prev.emailAccounts) ? prev.emailAccounts : []).filter(a => a.id !== id)
      if (accounts.length > 0 && !accounts.some(a => a.isDefault)) {
        accounts[0].isDefault = true
      }
      return { ...prev, emailAccounts: accounts }
    })
  }

  const setDefaultEmail = (id: string) => {
    setForm(prev => ({
      ...prev,
      emailAccounts: (Array.isArray(prev.emailAccounts) ? prev.emailAccounts : []).map(a => ({
        ...a,
        isDefault: a.id === id,
      })),
    }))
  }

  const startEditEmail = (account: EmailAccount) => {
    setEditingEmailId(account.id)
    setEditEmailForm({ email: account.email, label: account.label })
  }

  const saveEditEmail = () => {
    if (!editEmailForm.email.trim() || !editingEmailId) return
    setForm(prev => ({
      ...prev,
      emailAccounts: (Array.isArray(prev.emailAccounts) ? prev.emailAccounts : []).map(a =>
        a.id === editingEmailId ? { ...a, email: editEmailForm.email.trim(), label: editEmailForm.label.trim() || editEmailForm.email.trim() } : a
      ),
    }))
    setEditingEmailId(null)
    setEditEmailForm({ email: '', label: '' })
  }

  // Calendar Source Handlers
  const addCalendarSource = () => {
    if (!newCalForm.calendarId.trim()) return
    const newCal: CalendarSource = {
      id: `cs-${generateId()}`,
      calendarId: newCalForm.calendarId.trim(),
      label: newCalForm.label.trim() || newCalForm.calendarId.trim(),
      color: newCalForm.color,
      isEnabled: true,
    }
    setForm(prev => ({ ...prev, calendarSources: [...(Array.isArray(prev.calendarSources) ? prev.calendarSources : []), newCal] }))
    setNewCalForm({ calendarId: '', label: '', color: '#059669' })
    setShowNewCal(false)
  }

  const removeCalendarSource = (id: string) => {
    setForm(prev => ({
      ...prev,
      calendarSources: (Array.isArray(prev.calendarSources) ? prev.calendarSources : []).filter(c => c.id !== id),
    }))
  }

  const toggleCalendarSource = (id: string) => {
    setForm(prev => ({
      ...prev,
      calendarSources: (Array.isArray(prev.calendarSources) ? prev.calendarSources : []).map(c =>
        c.id === id ? { ...c, isEnabled: !c.isEnabled } : c
      ),
    }))
  }

  const startEditCal = (cal: CalendarSource) => {
    setEditingCalId(cal.id)
    setEditCalForm({ calendarId: cal.calendarId, label: cal.label, color: cal.color })
  }

  const saveEditCal = () => {
    if (!editCalForm.calendarId.trim() || !editingCalId) return
    setForm(prev => ({
      ...prev,
      calendarSources: (Array.isArray(prev.calendarSources) ? prev.calendarSources : []).map(c =>
        c.id === editingCalId ? { ...c, calendarId: editCalForm.calendarId.trim(), label: editCalForm.label.trim() || editCalForm.calendarId.trim(), color: editCalForm.color } : c
      ),
    }))
    setEditingCalId(null)
    setEditCalForm({ calendarId: '', label: '', color: '#059669' })
  }

  const emailAccounts = Array.isArray(form.emailAccounts) ? form.emailAccounts : []
  const calendarSources = Array.isArray(form.calendarSources) ? form.calendarSources : []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[hsl(160,35%,8%)]">Settings</h1>
        <p className="text-sm text-[hsl(160,25%,40%)] mt-1">Configure data sources, accounts, and preferences</p>
      </div>

      {saved && <InlineMessage type="success" message="Settings saved successfully" onDismiss={() => setSaved(false)} />}

      {/* Email Accounts - Full Width */}
      <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-[hsl(160,35%,8%)]">
              <FiMail className="w-4 h-4 text-[hsl(160,85%,35%)]" />
              Email Accounts
              <Badge variant="outline" className="ml-1 text-xs bg-[hsl(160,30%,93%)] border-[hsl(160,28%,88%)]">{emailAccounts.length}</Badge>
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowNewEmail(true)}
              className="rounded-[0.7rem] border-[hsl(160,28%,88%)] text-[hsl(160,85%,35%)] hover:bg-[hsl(160,30%,93%)] text-xs"
            >
              <FiPlus className="w-3.5 h-3.5 mr-1" /> Add Account
            </Button>
          </div>
          <CardDescription className="text-xs text-[hsl(160,25%,40%)]">
            Manage email accounts used for sending stakeholder updates via Gmail
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0 space-y-3">
          {emailAccounts.length === 0 && !showNewEmail && (
            <div className="text-center py-6 border border-dashed border-[hsl(160,28%,88%)] rounded-[0.7rem]">
              <FiMail className="w-8 h-8 mx-auto text-[hsl(160,25%,90%)] mb-2" />
              <p className="text-sm text-[hsl(160,25%,40%)]">No email accounts configured</p>
              <p className="text-xs text-[hsl(160,25%,40%)] mt-1">Add an email account to send stakeholder updates</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowNewEmail(true)}
                className="mt-3 rounded-[0.7rem] border-[hsl(160,28%,88%)] text-[hsl(160,85%,35%)]"
              >
                <FiPlus className="w-3.5 h-3.5 mr-1" /> Add First Account
              </Button>
            </div>
          )}

          {emailAccounts.map((account) => (
            <div key={account.id} className={cn(
              'flex items-center gap-3 p-3 rounded-[0.7rem] border transition-colors',
              account.isDefault ? 'bg-[hsl(160,85%,35%)]/5 border-[hsl(160,85%,35%)]/20' : 'bg-white/40 border-[hsl(160,28%,88%)]'
            )}>
              {editingEmailId === account.id ? (
                <div className="flex-1 flex flex-col sm:flex-row gap-2">
                  <Input
                    placeholder="email@example.com"
                    value={editEmailForm.email}
                    onChange={(e) => setEditEmailForm(prev => ({ ...prev, email: e.target.value }))}
                    className="rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm flex-1"
                  />
                  <Input
                    placeholder="Label (e.g. Work)"
                    value={editEmailForm.label}
                    onChange={(e) => setEditEmailForm(prev => ({ ...prev, label: e.target.value }))}
                    className="rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm w-full sm:w-40"
                  />
                  <div className="flex gap-1.5">
                    <Button size="sm" onClick={saveEditEmail} className="bg-[hsl(160,85%,35%)] text-white rounded-[0.7rem] text-xs px-3">Save</Button>
                    <Button size="sm" variant="outline" onClick={() => setEditingEmailId(null)} className="rounded-[0.7rem] text-xs px-3 border-[hsl(160,28%,88%)]">Cancel</Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="w-9 h-9 rounded-full bg-[hsl(160,85%,35%)]/10 flex items-center justify-center text-[hsl(160,85%,35%)] flex-shrink-0">
                    <FiMail className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-[hsl(160,35%,8%)] truncate">{account.email}</p>
                      {account.isDefault && (
                        <Badge variant="outline" className="text-[10px] bg-[hsl(160,85%,35%)]/10 text-[hsl(160,85%,35%)] border-[hsl(160,85%,35%)]/30">Default</Badge>
                      )}
                    </div>
                    <p className="text-xs text-[hsl(160,25%,40%)] truncate">{account.label}</p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {!account.isDefault && (
                      <Button variant="ghost" size="sm" onClick={() => setDefaultEmail(account.id)} className="text-[hsl(160,25%,40%)] hover:text-[hsl(160,85%,35%)] hover:bg-[hsl(160,30%,93%)] text-xs px-2 h-8">
                        Set Default
                      </Button>
                    )}
                    <button onClick={() => startEditEmail(account)} className="p-1.5 rounded-lg hover:bg-[hsl(160,30%,93%)] text-[hsl(160,25%,40%)] hover:text-[hsl(160,85%,35%)] transition-colors">
                      <FiEdit2 className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => removeEmailAccount(account.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-[hsl(160,25%,40%)] hover:text-[hsl(0,84%,60%)] transition-colors">
                      <FiTrash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}

          {showNewEmail && (
            <div className="p-3 rounded-[0.7rem] border border-dashed border-[hsl(160,85%,35%)]/40 bg-[hsl(160,85%,35%)]/5 space-y-2">
              <p className="text-xs font-medium text-[hsl(160,35%,8%)]">Add New Email Account</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  placeholder="email@example.com"
                  value={newEmailForm.email}
                  onChange={(e) => setNewEmailForm(prev => ({ ...prev, email: e.target.value }))}
                  className="rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/80 text-sm flex-1"
                  autoFocus
                />
                <Input
                  placeholder="Label (e.g. Work, Personal)"
                  value={newEmailForm.label}
                  onChange={(e) => setNewEmailForm(prev => ({ ...prev, label: e.target.value }))}
                  className="rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/80 text-sm w-full sm:w-48"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <Button size="sm" variant="outline" onClick={() => { setShowNewEmail(false); setNewEmailForm({ email: '', label: '' }) }} className="rounded-[0.7rem] text-xs border-[hsl(160,28%,88%)]">
                  Cancel
                </Button>
                <Button size="sm" onClick={addEmailAccount} disabled={!newEmailForm.email.trim()} className="bg-[hsl(160,85%,35%)] hover:bg-[hsl(160,85%,30%)] text-white rounded-[0.7rem] text-xs">
                  <FiPlus className="w-3 h-3 mr-1" /> Add
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Google Calendar Sources - Full Width */}
      <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-[hsl(160,35%,8%)]">
              <FiCalendar className="w-4 h-4 text-[hsl(160,85%,35%)]" />
              Google Calendar Sources
              <Badge variant="outline" className="ml-1 text-xs bg-[hsl(160,30%,93%)] border-[hsl(160,28%,88%)]">
                {calendarSources.filter(c => c.isEnabled).length} active
              </Badge>
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowNewCal(true)}
              className="rounded-[0.7rem] border-[hsl(160,28%,88%)] text-[hsl(160,85%,35%)] hover:bg-[hsl(160,30%,93%)] text-xs"
            >
              <FiPlus className="w-3.5 h-3.5 mr-1" /> Add Calendar
            </Button>
          </div>
          <CardDescription className="text-xs text-[hsl(160,25%,40%)]">
            Configure Google Calendar sources for scheduling review meetings and checking availability
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0 space-y-3">
          {calendarSources.length === 0 && !showNewCal && (
            <div className="text-center py-6 border border-dashed border-[hsl(160,28%,88%)] rounded-[0.7rem]">
              <FiCalendar className="w-8 h-8 mx-auto text-[hsl(160,25%,90%)] mb-2" />
              <p className="text-sm text-[hsl(160,25%,40%)]">No calendars configured</p>
              <p className="text-xs text-[hsl(160,25%,40%)] mt-1">Add a Google Calendar to schedule meetings and check availability</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowNewCal(true)}
                className="mt-3 rounded-[0.7rem] border-[hsl(160,28%,88%)] text-[hsl(160,85%,35%)]"
              >
                <FiPlus className="w-3.5 h-3.5 mr-1" /> Add First Calendar
              </Button>
            </div>
          )}

          {calendarSources.map((cal) => (
            <div key={cal.id} className={cn(
              'flex items-center gap-3 p-3 rounded-[0.7rem] border transition-colors',
              cal.isEnabled ? 'bg-white/40 border-[hsl(160,28%,88%)]' : 'bg-[hsl(160,25%,90%)]/30 border-[hsl(160,28%,88%)]/50 opacity-60'
            )}>
              {editingCalId === cal.id ? (
                <div className="flex-1 space-y-2">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      placeholder="Calendar ID (e.g. primary or email)"
                      value={editCalForm.calendarId}
                      onChange={(e) => setEditCalForm(prev => ({ ...prev, calendarId: e.target.value }))}
                      className="rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm flex-1"
                    />
                    <Input
                      placeholder="Label"
                      value={editCalForm.label}
                      onChange={(e) => setEditCalForm(prev => ({ ...prev, label: e.target.value }))}
                      className="rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm w-full sm:w-40"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-[hsl(160,25%,40%)]">Color:</span>
                      {CALENDAR_COLORS.map(c => (
                        <button key={c} onClick={() => setEditCalForm(prev => ({ ...prev, color: c }))} className={cn('w-5 h-5 rounded-full border-2 transition-all', editCalForm.color === c ? 'border-[hsl(160,35%,8%)] scale-110' : 'border-transparent')} style={{ backgroundColor: c }} />
                      ))}
                    </div>
                    <div className="flex gap-1.5">
                      <Button size="sm" onClick={saveEditCal} className="bg-[hsl(160,85%,35%)] text-white rounded-[0.7rem] text-xs px-3">Save</Button>
                      <Button size="sm" variant="outline" onClick={() => setEditingCalId(null)} className="rounded-[0.7rem] text-xs px-3 border-[hsl(160,28%,88%)]">Cancel</Button>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${cal.color}15` }}>
                    <FiCalendar className="w-4 h-4" style={{ color: cal.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: cal.color }} />
                      <p className="text-sm font-medium text-[hsl(160,35%,8%)] truncate">{cal.label}</p>
                    </div>
                    <p className="text-xs text-[hsl(160,25%,40%)] truncate ml-[18px]">{cal.calendarId}</p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <Switch
                      checked={cal.isEnabled}
                      onCheckedChange={() => toggleCalendarSource(cal.id)}
                    />
                    <button onClick={() => startEditCal(cal)} className="p-1.5 rounded-lg hover:bg-[hsl(160,30%,93%)] text-[hsl(160,25%,40%)] hover:text-[hsl(160,85%,35%)] transition-colors">
                      <FiEdit2 className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => removeCalendarSource(cal.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-[hsl(160,25%,40%)] hover:text-[hsl(0,84%,60%)] transition-colors">
                      <FiTrash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}

          {showNewCal && (
            <div className="p-3 rounded-[0.7rem] border border-dashed border-[hsl(160,85%,35%)]/40 bg-[hsl(160,85%,35%)]/5 space-y-2">
              <p className="text-xs font-medium text-[hsl(160,35%,8%)]">Add New Calendar Source</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  placeholder="Calendar ID (e.g. primary, team@company.com)"
                  value={newCalForm.calendarId}
                  onChange={(e) => setNewCalForm(prev => ({ ...prev, calendarId: e.target.value }))}
                  className="rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/80 text-sm flex-1"
                  autoFocus
                />
                <Input
                  placeholder="Label (e.g. Product Team)"
                  value={newCalForm.label}
                  onChange={(e) => setNewCalForm(prev => ({ ...prev, label: e.target.value }))}
                  className="rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/80 text-sm w-full sm:w-48"
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-[hsl(160,25%,40%)]">Color:</span>
                  {CALENDAR_COLORS.map(c => (
                    <button key={c} onClick={() => setNewCalForm(prev => ({ ...prev, color: c }))} className={cn('w-5 h-5 rounded-full border-2 transition-all', newCalForm.color === c ? 'border-[hsl(160,35%,8%)] scale-110' : 'border-transparent')} style={{ backgroundColor: c }} />
                  ))}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => { setShowNewCal(false); setNewCalForm({ calendarId: '', label: '', color: '#059669' }) }} className="rounded-[0.7rem] text-xs border-[hsl(160,28%,88%)]">
                    Cancel
                  </Button>
                  <Button size="sm" onClick={addCalendarSource} disabled={!newCalForm.calendarId.trim()} className="bg-[hsl(160,85%,35%)] hover:bg-[hsl(160,85%,30%)] text-white rounded-[0.7rem] text-xs">
                    <FiPlus className="w-3 h-3 mr-1" /> Add
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* GitHub */}
        <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-[hsl(160,35%,8%)]">
              <FiGithub className="w-4 h-4" />
              GitHub Configuration
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 space-y-3">
            <div>
              <Label className="text-xs font-medium text-[hsl(160,25%,40%)]">Repository Names</Label>
              <Textarea
                placeholder="org/repo-name, one per line or comma-separated"
                value={form.githubRepos}
                onChange={(e) => setForm(prev => ({ ...prev, githubRepos: e.target.value }))}
                rows={3}
                className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm"
              />
              <p className="text-[10px] text-[hsl(160,25%,40%)] mt-1">Comma-separated or one per line</p>
            </div>
          </CardContent>
        </Card>

        {/* HubSpot */}
        <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-[hsl(160,35%,8%)]">
              <FiDatabase className="w-4 h-4 text-[hsl(45,80%,35%)]" />
              HubSpot Configuration
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 space-y-3">
            <div>
              <Label className="text-xs font-medium text-[hsl(160,25%,40%)]">Pipeline ID</Label>
              <Input
                placeholder="pipeline-prod-001"
                value={form.hubspotPipelineId}
                onChange={(e) => setForm(prev => ({ ...prev, hubspotPipelineId: e.target.value }))}
                className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm"
              />
            </div>
          </CardContent>
        </Card>

        {/* Email Defaults */}
        <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-[hsl(160,35%,8%)]">
              <FiMail className="w-4 h-4 text-[hsl(160,85%,35%)]" />
              Email Defaults
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 space-y-3">
            <div>
              <Label className="text-xs font-medium text-[hsl(160,25%,40%)]">Default Recipients</Label>
              <Input
                placeholder="cto@acme.com, pm@acme.com"
                value={form.defaultRecipients}
                onChange={(e) => setForm(prev => ({ ...prev, defaultRecipients: e.target.value }))}
                className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm"
              />
            </div>
            <div>
              <Label className="text-xs font-medium text-[hsl(160,25%,40%)]">Email Signature</Label>
              <Textarea
                placeholder="Best regards,\nYour Name"
                value={form.emailSignature}
                onChange={(e) => setForm(prev => ({ ...prev, emailSignature: e.target.value }))}
                rows={3}
                className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm"
              />
            </div>
          </CardContent>
        </Card>

        {/* Calendar Defaults */}
        <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-[0.875rem]">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-[hsl(160,35%,8%)]">
              <FiCalendar className="w-4 h-4 text-[hsl(160,85%,35%)]" />
              Calendar Defaults
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 space-y-3">
            <div>
              <Label className="text-xs font-medium text-[hsl(160,25%,40%)]">Default Calendar</Label>
              {calendarSources.length > 0 ? (
                <Select value={form.defaultCalendar} onValueChange={(val) => setForm(prev => ({ ...prev, defaultCalendar: val }))}>
                  <SelectTrigger className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm">
                    <SelectValue placeholder="Select calendar" />
                  </SelectTrigger>
                  <SelectContent>
                    {calendarSources.filter(c => c.isEnabled).map(c => (
                      <SelectItem key={c.id} value={c.label}>
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: c.color }} />
                          {c.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  placeholder="Product Team"
                  value={form.defaultCalendar}
                  onChange={(e) => setForm(prev => ({ ...prev, defaultCalendar: e.target.value }))}
                  className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm"
                />
              )}
            </div>
            <div>
              <Label className="text-xs font-medium text-[hsl(160,25%,40%)]">Default Meeting Duration</Label>
              <Select value={form.defaultMeetingDuration} onValueChange={(val) => setForm(prev => ({ ...prev, defaultMeetingDuration: val }))}>
                <SelectTrigger className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="30">30 minutes</SelectItem>
                  <SelectItem value="45">45 minutes</SelectItem>
                  <SelectItem value="60">60 minutes</SelectItem>
                  <SelectItem value="90">90 minutes</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-medium text-[hsl(160,25%,40%)]">Buffer Time (minutes)</Label>
              <Input
                type="number"
                placeholder="15"
                value={form.bufferTime}
                onChange={(e) => setForm(prev => ({ ...prev, bufferTime: e.target.value }))}
                className="mt-1 rounded-[0.7rem] border-[hsl(160,28%,88%)] bg-white/60 text-sm"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button onClick={handleSave} className="bg-[hsl(160,85%,35%)] hover:bg-[hsl(160,85%,30%)] text-white rounded-[0.875rem] px-6">
          <FiCheckCircle className="w-4 h-4 mr-2" /> Save Settings
        </Button>
      </div>
    </div>
  )
}

// ----- ErrorBoundary -----
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ==============================
// MAIN PAGE COMPONENT
// ==============================
export default function Page() {
  // ----- State -----
  const [view, setView] = useState<ViewType>('dashboard')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [showSample, setShowSample] = useState(false)

  const [reports, setReports] = useState<StoredReport[]>([])
  const [emailHistory, setEmailHistory] = useState<EmailRecord[]>([])
  const [meetingHistory, setMeetingHistory] = useState<MeetingRecord[]>([])
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)

  const [activeReport, setActiveReport] = useState<StoredReport | null>(null)
  const [generating, setGenerating] = useState(false)
  const [sendingEmail, setSendingEmail] = useState(false)
  const [schedulingMeeting, setSchedulingMeeting] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [generationError, setGenerationError] = useState<string | null>(null)

  const [emailFeedback, setEmailFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [meetingFeedback, setMeetingFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  // ----- Load from localStorage on mount -----
  useEffect(() => {
    setReports(loadFromLS<StoredReport[]>('productsync_reports', []))
    setEmailHistory(loadFromLS<EmailRecord[]>('productsync_emails', []))
    setMeetingHistory(loadFromLS<MeetingRecord[]>('productsync_meetings', []))
    setSettings(loadFromLS<AppSettings>('productsync_settings', DEFAULT_SETTINGS))
  }, [])

  // ----- Persist to localStorage on changes -----
  useEffect(() => { if (reports.length > 0) saveToLS('productsync_reports', reports) }, [reports])
  useEffect(() => { if (emailHistory.length > 0) saveToLS('productsync_emails', emailHistory) }, [emailHistory])
  useEffect(() => { if (meetingHistory.length > 0) saveToLS('productsync_meetings', meetingHistory) }, [meetingHistory])

  // ----- Generate Report -----
  const handleGenerateReport = useCallback(async () => {
    setGenerating(true)
    setGenerationError(null)
    setActiveAgentId(ROADMAP_AGENT_ID)

    const repos = settings.githubRepos || 'acme/product-core'
    const pipeline = settings.hubspotPipelineId || 'default'

    const message = `Generate a comprehensive roadmap report. Fetch data from GitHub repositories: ${repos}. Fetch HubSpot data from pipeline: ${pipeline}. Synthesize all findings into a structured roadmap report with feature progress, pipeline changes, blockers, and highlights.`

    try {
      const result = await callAIAgent(message, ROADMAP_AGENT_ID)
      setActiveAgentId(null)

      if (result.success) {
        const data = result?.response?.result
        const newReport: StoredReport = {
          id: generateId(),
          date: new Date().toISOString(),
          title: data?.report_title ?? 'Roadmap Report',
          status: 'Draft',
          data: {
            report_title: data?.report_title ?? 'Roadmap Report',
            generated_at: data?.generated_at ?? new Date().toISOString(),
            github_data: {
              issues_count: data?.github_data?.issues_count ?? 0,
              prs_count: data?.github_data?.prs_count ?? 0,
              milestones_count: data?.github_data?.milestones_count ?? 0,
              summary: data?.github_data?.summary ?? '',
            },
            hubspot_data: {
              deals_count: data?.hubspot_data?.deals_count ?? 0,
              tickets_count: data?.hubspot_data?.tickets_count ?? 0,
              feedback_count: data?.hubspot_data?.feedback_count ?? 0,
              summary: data?.hubspot_data?.summary ?? '',
            },
            feature_progress: Array.isArray(data?.feature_progress) ? data.feature_progress : [],
            pipeline_changes: Array.isArray(data?.pipeline_changes) ? data.pipeline_changes : [],
            blockers: Array.isArray(data?.blockers) ? data.blockers : [],
            highlights: Array.isArray(data?.highlights) ? data.highlights : [],
            executive_summary: data?.executive_summary ?? '',
          },
        }
        setReports(prev => [newReport, ...prev])
        setActiveReport(newReport)
        setView('report-review')
      } else {
        setGenerationError(result?.error ?? 'Failed to generate report. Please try again.')
      }
    } catch {
      setActiveAgentId(null)
      setGenerationError('Network error. Please check your connection and try again.')
    }

    setGenerating(false)
  }, [settings])

  // ----- Send Email -----
  const handleSendEmail = useCallback(async (recipients: string, subject: string, body: string, senderAccount?: string) => {
    setSendingEmail(true)
    setEmailFeedback(null)
    setActiveAgentId(EMAIL_AGENT_ID)

    const senderPart = senderAccount ? ` Send from the email account: ${senderAccount}.` : ''
    const message = `Send an email to ${recipients} with subject: ${subject}.${senderPart} Email body: ${body}`

    try {
      const result = await callAIAgent(message, EMAIL_AGENT_ID)
      setActiveAgentId(null)

      if (result.success) {
        const data = result?.response?.result
        const recipientList = Array.isArray(data?.recipients) ? data.recipients : recipients.split(',').map((r: string) => r.trim())
        const newEmail: EmailRecord = {
          id: generateId(),
          date: new Date().toISOString(),
          recipients: recipientList,
          subject: data?.subject ?? subject,
          status: data?.email_sent ? 'Delivered' : (data?.status_message ?? 'Pending'),
        }
        setEmailHistory(prev => [newEmail, ...prev])

        if (activeReport) {
          setReports(prev => prev.map(r => r.id === activeReport.id ? { ...r, status: 'Sent' as const } : r))
          setActiveReport(prev => prev ? { ...prev, status: 'Sent' as const } : prev)
        }

        const rcptCount = recipientList.length
        setEmailFeedback({ type: 'success', message: data?.status_message ?? `Email sent to ${rcptCount} recipient${rcptCount !== 1 ? 's' : ''}` })
      } else {
        setEmailFeedback({ type: 'error', message: result?.error ?? 'Failed to send email. Please try again.' })
      }
    } catch {
      setActiveAgentId(null)
      setEmailFeedback({ type: 'error', message: 'Network error. Please try again.' })
    }

    setSendingEmail(false)
  }, [activeReport])

  // ----- Schedule Meeting -----
  const handleScheduleMeeting = useCallback(async (attendees: string, title: string, date: string, time: string, duration: string, agenda: string, calendarSource?: string) => {
    setSchedulingMeeting(true)
    setMeetingFeedback(null)
    setActiveAgentId(MEETING_AGENT_ID)

    const calPart = calendarSource ? ` Use the calendar: ${calendarSource}.` : ''
    const message = `Schedule a meeting titled '${title}' with attendees ${attendees} on ${date} at ${time} for ${duration} minutes.${calPart} Agenda: ${agenda}`

    try {
      const result = await callAIAgent(message, MEETING_AGENT_ID)
      setActiveAgentId(null)

      if (result.success) {
        const data = result?.response?.result
        const newMeeting: MeetingRecord = {
          id: generateId(),
          date: new Date().toISOString(),
          title: data?.event_title ?? title,
          attendees: Array.isArray(data?.attendees) ? data.attendees : attendees.split(',').map((a: string) => a.trim()),
          eventDate: data?.event_date ?? date,
          eventTime: data?.event_time ?? time,
        }
        setMeetingHistory(prev => [newMeeting, ...prev])

        if (activeReport) {
          setReports(prev => prev.map(r => r.id === activeReport.id ? { ...r, status: 'Meeting Scheduled' as const } : r))
          setActiveReport(prev => prev ? { ...prev, status: 'Meeting Scheduled' as const } : prev)
        }

        const link = data?.calendar_link
        setMeetingFeedback({
          type: 'success',
          message: data?.status_message ?? `Meeting "${data?.event_title ?? title}" scheduled for ${data?.event_date ?? date} at ${data?.event_time ?? time}${link ? '. Calendar link: ' + link : ''}`,
        })
      } else {
        setMeetingFeedback({ type: 'error', message: result?.error ?? 'Failed to schedule meeting. Please try again.' })
      }
    } catch {
      setActiveAgentId(null)
      setMeetingFeedback({ type: 'error', message: 'Network error. Please try again.' })
    }

    setSchedulingMeeting(false)
  }, [activeReport])

  // ----- Settings -----
  const handleSaveSettings = useCallback((s: AppSettings) => {
    setSettings(s)
    saveToLS('productsync_settings', s)
  }, [])

  // ----- Delete Report -----
  const handleDeleteReport = useCallback((id: string) => {
    setReports(prev => {
      const updated = prev.filter(r => r.id !== id)
      saveToLS('productsync_reports', updated)
      return updated
    })
  }, [])

  // ----- View Report -----
  const handleViewReport = useCallback((r: StoredReport) => {
    setActiveReport(r)
    setEmailFeedback(null)
    setMeetingFeedback(null)
    setView('report-review')
  }, [])

  // ----- Navigate back -----
  const handleBack = useCallback(() => {
    setView('dashboard')
    setActiveReport(null)
    setEmailFeedback(null)
    setMeetingFeedback(null)
  }, [])

  return (
    <ErrorBoundary>
      <div style={{ ...THEME_VARS, background: 'linear-gradient(135deg, hsl(160 40% 94%) 0%, hsl(180 35% 93%) 30%, hsl(160 35% 95%) 60%, hsl(140 40% 94%) 100%)', letterSpacing: '-0.01em', lineHeight: '1.55' }} className="min-h-screen font-sans">
        <div className="min-h-screen">
          <div className="flex">
            {/* Sidebar */}
            <Sidebar view={view} setView={(v) => { setView(v); setActiveReport(null); setEmailFeedback(null); setMeetingFeedback(null) }} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

            {/* Main Content */}
            <main className="flex-1 min-h-screen overflow-y-auto">
              {/* Top Bar */}
              <header className="sticky top-0 z-30 bg-white/60 backdrop-blur-[16px] border-b border-white/[0.18] px-4 sm:px-6 py-3 flex items-center justify-between">
                <button onClick={() => setMobileOpen(true)} className="lg:hidden p-2 hover:bg-[hsl(160,30%,93%)] rounded-lg mr-3">
                  <FiMenu className="w-5 h-5 text-[hsl(160,35%,8%)]" />
                </button>
                <div className="flex items-center gap-2 lg:hidden">
                  <div className="w-7 h-7 rounded-lg bg-[hsl(160,85%,35%)] flex items-center justify-center text-white">
                    <FiLayers className="w-4 h-4" />
                  </div>
                  <span className="text-base font-semibold tracking-tight text-[hsl(160,35%,8%)]">ProductSync</span>
                </div>
                <div className="hidden lg:block" />
                <div className="flex items-center gap-3">
                  <Label htmlFor="sample-toggle" className="text-xs text-[hsl(160,25%,40%)] cursor-pointer">Sample Data</Label>
                  <Switch id="sample-toggle" checked={showSample} onCheckedChange={setShowSample} />
                </div>
              </header>

              {/* Page Content */}
              <div className="p-4 sm:p-6 lg:p-8 max-w-[1200px] mx-auto">
                {/* Generation error */}
                {generationError && (
                  <div className="mb-6">
                    <InlineMessage type="error" message={generationError} onDismiss={() => setGenerationError(null)} />
                  </div>
                )}

                {view === 'dashboard' && (
                  <DashboardView
                    reports={reports}
                    emailHistory={emailHistory}
                    meetingHistory={meetingHistory}
                    onGenerateReport={handleGenerateReport}
                    generating={generating}
                    activeAgentId={activeAgentId}
                    showSample={showSample}
                    onViewReport={handleViewReport}
                  />
                )}

                {view === 'report-review' && activeReport && (
                  <ReportReviewView
                    report={activeReport}
                    onBack={handleBack}
                    onSendEmail={handleSendEmail}
                    onScheduleMeeting={handleScheduleMeeting}
                    sendingEmail={sendingEmail}
                    schedulingMeeting={schedulingMeeting}
                    emailFeedback={emailFeedback}
                    meetingFeedback={meetingFeedback}
                    activeAgentId={activeAgentId}
                    settings={settings}
                    clearEmailFeedback={() => setEmailFeedback(null)}
                    clearMeetingFeedback={() => setMeetingFeedback(null)}
                  />
                )}

                {view === 'report-review' && !activeReport && (
                  <div className="text-center py-16">
                    <FiFileText className="w-12 h-12 mx-auto text-[hsl(160,25%,90%)] mb-3" />
                    <p className="text-sm text-[hsl(160,25%,40%)]">No report selected</p>
                    <Button variant="outline" className="mt-4 rounded-[0.875rem]" onClick={() => setView('dashboard')}>
                      <FiArrowLeft className="w-4 h-4 mr-2" /> Back to Dashboard
                    </Button>
                  </div>
                )}

                {view === 'history' && (
                  <ReportHistoryView
                    reports={reports}
                    showSample={showSample}
                    onViewReport={handleViewReport}
                    onDeleteReport={handleDeleteReport}
                  />
                )}

                {view === 'settings' && (
                  <SettingsView settings={settings} onSave={handleSaveSettings} />
                )}

                {/* Agent Activity Footer */}
                <div className="mt-8 lg:hidden">
                  <AgentInfoPanel activeAgentId={activeAgentId} />
                </div>
              </div>
            </main>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}
