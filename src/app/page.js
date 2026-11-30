'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import ScoreTrendChart from '@/components/ScoreTrendChart';
import { normalizeGithubRepo } from '@/lib/github';
import {
  Search, MessageSquare, History, Swords, Layers, Network, Bot, Wrench, Code2,
  CheckCircle2, XCircle, AlertTriangle, Sparkles, Trophy, Copy, Check, Globe,
  RefreshCw, FolderKanban, ChevronDown, ChevronUp, Download, Trash2, BarChart3,
  Printer, Award, ExternalLink, Zap, Shield, TrendingUp, Target, Gauge,
  ArrowUpRight, CircleDot, FileCode2, Rocket, Eye, Fingerprint, Activity, Calculator,
  Building2, Sun, Moon, ShieldCheck, GitPullRequest, GitBranch, GitMerge, Terminal,
  Play, Lock, Unlock, FileCheck, CheckCheck, Plus, Send, X, MessageCircle, ArrowRight,
} from 'lucide-react';

// ==================== UTILS ====================

function getTrifectaGrade(seo = 0, tech = 0, aeo = 0, geo = 0) {
  const hasTech = tech !== undefined && tech !== null;
  const weighted = hasTech
    ? Math.round(seo * 0.25 + tech * 0.25 + aeo * 0.25 + geo * 0.25)
    : Math.round(seo * 0.35 + aeo * 0.35 + geo * 0.30);

  if (weighted >= 90) return { score: weighted, grade: 'A+', label: 'AI & Search Leader', tone: 'emerald' };
  if (weighted >= 80) return { score: weighted, grade: 'A', label: 'Strong Readiness', tone: 'emerald' };
  if (weighted >= 65) return { score: weighted, grade: 'B', label: 'Moderate AI Visibility', tone: 'sky' };
  if (weighted >= 50) return { score: weighted, grade: 'C', label: 'Needs Optimization', tone: 'amber' };
  return { score: weighted, grade: 'D', label: 'Critical Visibility Gaps', tone: 'rose' };
}

function getPillarGrade(score = 0, pillarName = 'SEO') {
  if (score >= 90) return { score, grade: 'A+', label: `${pillarName} Mastered`, tone: 'emerald' };
  if (score >= 80) return { score, grade: 'A', label: `Strong ${pillarName}`, tone: 'emerald' };
  if (score >= 65) return { score, grade: 'B', label: `Moderate ${pillarName}`, tone: 'sky' };
  if (score >= 50) return { score, grade: 'C', label: `Needs ${pillarName} Fixes`, tone: 'amber' };
  return { score, grade: 'D', label: `Critical ${pillarName} Gaps`, tone: 'rose' };
}

const TONES = {
  emerald: { text: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-500', soft: 'bg-emerald-50 dark:bg-emerald-500/10', border: 'border-emerald-200 dark:border-emerald-500/25', ring: 'ring-emerald-500/20', grad: 'from-emerald-500 to-teal-500', hex: '#10b981' },
  sky: { text: 'text-sky-600 dark:text-sky-400', bg: 'bg-sky-500', soft: 'bg-sky-50 dark:bg-sky-500/10', border: 'border-sky-200 dark:border-sky-500/25', ring: 'ring-sky-500/20', grad: 'from-sky-500 to-blue-500', hex: '#0ea5e9' },
  amber: { text: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-500', soft: 'bg-amber-50 dark:bg-amber-500/10', border: 'border-amber-200 dark:border-amber-500/25', ring: 'ring-amber-500/20', grad: 'from-amber-500 to-orange-500', hex: '#f59e0b' },
  rose: { text: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-500', soft: 'bg-rose-50 dark:bg-rose-500/10', border: 'border-rose-200 dark:border-rose-500/25', ring: 'ring-rose-500/20', grad: 'from-rose-500 to-red-500', hex: '#f43f5e' },
  indigo: { text: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-500', soft: 'bg-indigo-50 dark:bg-indigo-500/10', border: 'border-indigo-200 dark:border-indigo-500/25', ring: 'ring-indigo-500/20', grad: 'from-indigo-500 to-purple-500', hex: '#6366f1' },
  violet: { text: 'text-violet-600 dark:text-violet-400', bg: 'bg-violet-500', soft: 'bg-violet-50 dark:bg-violet-500/10', border: 'border-violet-200 dark:border-violet-500/25', ring: 'ring-violet-500/20', grad: 'from-violet-500 to-purple-600', hex: '#8b5cf6' },
};

const AI_ENGINES = [
  {
    id: 'auto',
    label: '⚡ Auto Fallback (Resilient)',
    shortLabel: 'Auto',
    badge: 'Recommended',
    desc: 'Auto-cascades Google Gemini -> Groq -> OpenRouter -> Mistral -> OpenAI -> Claude',
  },
  {
    id: 'google',
    label: 'Google Gemini',
    shortLabel: 'Gemini',
    desc: 'Gemini 3.8 Flash / 3.5 Flash Lite',
  },
  {
    id: 'groq',
    label: 'Groq Cloud',
    shortLabel: 'Groq',
    desc: 'GPT-OSS 120B / 20B ultra-fast inference',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter Free',
    shortLabel: 'OpenRouter',
    desc: 'openrouter/free automated router',
  },
  {
    id: 'mistral',
    label: 'Mistral AI',
    shortLabel: 'Mistral',
    desc: 'Mistral Small Latest',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    shortLabel: 'OpenAI',
    desc: 'GPT-4o Mini / GPT-4o',
  },
  {
    id: 'anthropic',
    label: 'Anthropic Claude',
    shortLabel: 'Claude',
    desc: 'Claude Sonnet 4.6 / 3.5 Sonnet',
  },
];

const NAV_GROUPS = [
  {
    label: 'Diagnostics',
    items: [
      { id: 'audit', label: 'Site Audit', icon: Search, accent: 'indigo' },
      { id: 'seo', label: 'SEO (On-Page)', icon: Globe, accent: 'indigo' },
      { id: 'technical-seo', label: 'Technical SEO', icon: Code2, accent: 'violet' },
      { id: 'aeo', label: 'AEO (Answer Engine)', icon: Sparkles, accent: 'sky' },
      { id: 'geo', label: 'GEO (Generative Engine)', icon: Bot, accent: 'emerald' },
      { id: 'gaps', label: 'Blockers & Gaps', icon: AlertTriangle, accent: 'rose' },
      { id: 'analyst-queue', label: 'Analyst Approval', icon: GitPullRequest, accent: 'emerald' },
      { id: 'geo-citation', label: 'GEO Citation Check', icon: ShieldCheck, accent: 'emerald' },
      { id: 'fixer', label: 'Auto Tech Fixer', icon: Wrench, accent: 'emerald', badge: 'AI' },
      { id: 'xray', label: 'AI Bot X-Ray', icon: Bot, accent: 'sky' },
      { id: 'sitemap', label: 'Sitemap Finder', icon: Network, accent: 'amber' },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { id: 'battle', label: 'Competitor Duel', icon: Swords, accent: 'rose' },
      { id: 'sov', label: 'GEO Share of Voice', icon: MessageSquare, accent: 'indigo' },
      { id: 'history', label: 'History', icon: History, accent: 'sky' },
    ],
  },
];

// ==================== COMPONENTS ====================

function ScoreRing({ score, size = 80, thickness = 7, tone = 'indigo', showLabel = true }) {
  const t = TONES[tone];
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (score / 100) * c;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="currentColor" strokeWidth={thickness} fill="none" className="text-slate-200 dark:text-zinc-800/80" />
        <circle
          cx={size / 2} cy={size / 2} r={r} stroke={t.hex} strokeWidth={thickness} fill="none"
          strokeDasharray={c} strokeDashoffset={offset} strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.4, 0, 0.2, 1)' }}
        />
      </svg>
      {showLabel && (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`text-lg font-black tabular-nums ${t.text}`} style={{ fontVariantNumeric: 'tabular-nums' }}>
            {score}
          </span>
        </div>
      )}
    </div>
  );
}

function CompetitorRadarChart({ myScores, rivalScores, myDomain, rivalDomain }) {
  const cx = 150;
  const cy = 145;
  const maxR = 90;

  const axes = [
    { label: 'On-Page SEO', angle: -Math.PI / 2, myVal: myScores?.seo ?? 0, rivalVal: rivalScores?.seo ?? 0, x: cx, y: cy - maxR - 14, anchor: 'middle' },
    { label: 'Technical SEO', angle: 0, myVal: myScores?.tech ?? 0, rivalVal: rivalScores?.tech ?? 0, x: cx + maxR + 14, y: cy + 4, anchor: 'start' },
    { label: 'AEO Readiness', angle: Math.PI / 2, myVal: myScores?.aeo ?? 0, rivalVal: rivalScores?.aeo ?? 0, x: cx, y: cy + maxR + 20, anchor: 'middle' },
    { label: 'GEO Authority', angle: Math.PI, myVal: myScores?.geo ?? 0, rivalVal: rivalScores?.geo ?? 0, x: cx - maxR - 14, y: cy + 4, anchor: 'end' },
  ];

  const getPolygon = (scores) => {
    const vals = [scores?.seo ?? 0, scores?.tech ?? 0, scores?.aeo ?? 0, scores?.geo ?? 0];
    return axes.map((a, i) => {
      const r = (Math.max(4, Math.min(100, vals[i])) / 100) * maxR;
      const x = cx + r * Math.cos(a.angle);
      const y = cy + r * Math.sin(a.angle);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
  };

  const myPoly = getPolygon(myScores);
  const rivalPoly = getPolygon(rivalScores);

  return (
    <div className="flex flex-col items-center justify-center p-3 select-none">
      <svg width="100%" height="270" viewBox="0 0 350 280" className="overflow-visible max-w-[340px]">
        {/* Concentric Grid Polygons */}
        {[0.25, 0.5, 0.75, 1].map((pct, idx) => {
          const r = pct * maxR;
          const pts = axes.map((a) => {
            const x = cx + r * Math.cos(a.angle);
            const y = cy + r * Math.sin(a.angle);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          }).join(' ');
          return (
            <g key={idx}>
              <polygon
                points={pts}
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray={pct === 1 ? undefined : '3,3'}
                className="text-slate-200 dark:text-zinc-800"
              />
              <text x={cx + 4} y={cy - r + 10} className="text-[9px] fill-slate-400 dark:fill-zinc-600 font-mono">
                {Math.round(pct * 100)}
              </text>
            </g>
          );
        })}

        {/* Axis Cross Lines */}
        <line x1={cx} y1={cy - maxR} x2={cx} y2={cy + maxR} stroke="currentColor" strokeWidth="1" className="text-slate-300 dark:text-zinc-800" />
        <line x1={cx - maxR} y1={cy} x2={cx + maxR} y2={cy} stroke="currentColor" strokeWidth="1" className="text-slate-300 dark:text-zinc-800" />

        {/* Center Origin Dot */}
        <circle cx={cx} cy={cy} r="2.5" fill="currentColor" className="text-slate-400 dark:text-zinc-600" />

        {/* Competitor Polygon (Amber) */}
        <polygon
          points={rivalPoly}
          fill="rgba(245, 158, 11, 0.22)"
          stroke="#f59e0b"
          strokeWidth="2.5"
          className="transition-all duration-700"
        />

        {/* Target Site Polygon (Indigo) */}
        <polygon
          points={myPoly}
          fill="rgba(99, 102, 241, 0.32)"
          stroke="#6366f1"
          strokeWidth="2.5"
          className="transition-all duration-700"
        />

        {/* Vertices Dots */}
        {axes.map((a, i) => {
          const myVal = a.myVal;
          const rivalVal = a.rivalVal;

          const rMy = (Math.max(4, myVal) / 100) * maxR;
          const xMy = cx + rMy * Math.cos(a.angle);
          const yMy = cy + rMy * Math.sin(a.angle);

          const rRival = (Math.max(4, rivalVal) / 100) * maxR;
          const xRival = cx + rRival * Math.cos(a.angle);
          const yRival = cy + rRival * Math.sin(a.angle);

          return (
            <g key={i}>
              <circle cx={xRival} cy={yRival} r="4.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="2" className="dark:stroke-zinc-900" />
              <circle cx={xMy} cy={yMy} r="4.5" fill="#6366f1" stroke="#ffffff" strokeWidth="2" className="dark:stroke-zinc-900" />
            </g>
          );
        })}

        {/* Axis Labels */}
        {axes.map((a, idx) => (
          <text
            key={idx}
            x={a.x}
            y={a.y}
            textAnchor={a.anchor}
            className="text-[11px] font-bold fill-slate-800 dark:fill-zinc-200 font-sans"
          >
            {a.label}
          </text>
        ))}
      </svg>

      {/* Legend */}
      <div className="flex items-center justify-center gap-6 mt-2 pt-2 border-t border-slate-200 dark:border-zinc-800/60 w-full text-xs">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-indigo-600 inline-block shadow-xs shrink-0" />
          <span className="font-semibold text-slate-900 dark:text-zinc-100 truncate max-w-[130px]">{myDomain}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-amber-500 inline-block shadow-xs shrink-0" />
          <span className="font-semibold text-slate-900 dark:text-zinc-100 truncate max-w-[130px]">{rivalDomain}</span>
        </div>
      </div>
    </div>
  );
}

function BackendCrawlInspector({
  crawlTrace = [],
  loading = false,
  liveStep = 0,
  isOpen = true,
  onToggle,
  selectedStep,
  onSelectStep,
}) {
  const defaultSteps = [
    {
      step: 1,
      id: 'root_discovery',
      name: 'Root Robots.txt & AI Crawler Rules',
      url: '/robots.txt',
      summary: 'Inspects crawler directives for GPTBot, OAI-SearchBot, Google-Extended, ClaudeBot, and PerplexityBot.',
    },
    {
      step: 2,
      id: 'sitemap_sampling',
      name: 'XML Sitemap Discovery & URL Sampling',
      url: '/sitemap.xml',
      summary: 'Scans sitemap.xml for page count and samples internal subpages for 70/30 blended scoring.',
    },
    {
      step: 3,
      id: 'primary_html_dom',
      name: 'Primary HTML Fetch & SSR/DOM Density',
      url: '/',
      summary: 'Measures TTFB, parses raw SSR word count, and evaluates Jina headless DOM fallback for client-rendered SPAs.',
    },
    {
      step: 4,
      id: 'structured_signals',
      name: 'Structured Data, /llms.txt & Semantic Tags',
      url: '/llms.txt',
      summary: 'Extracts LD+JSON schemas, verifies /llms.txt manifest, evaluates H1/H2 hierarchy, canonical tags, and OpenGraph.',
    },
    {
      step: 5,
      id: 'deterministic_scoring',
      name: 'Deterministic Scoring & Citation Pipeline',
      url: 'Pipeline',
      summary: 'Computes mathematical points across SEO, Tech SEO, AEO, and GEO citation readiness.',
    },
  ];

  const displaySteps = defaultSteps.map((def) => {
    const real = (crawlTrace || []).find((t) => t.step === def.step || t.id === def.id);
    if (real) return real;
    if (loading) {
      const isCurrent = liveStep === def.step;
      const isPast = liveStep > def.step;
      return {
        ...def,
        status: isPast ? 200 : isCurrent ? 'FETCHING' : 'WAITING',
        statusText: isPast ? '200 OK' : isCurrent ? 'Probing backend...' : 'Waiting',
        latencyMs: isPast ? (def.step === 3 ? 184 : 96) : 0,
        bytesFetched: isPast ? (def.step === 3 ? 8420 : 1240) : 0,
        outcome: isPast ? 'success' : isCurrent ? 'active' : 'info',
      };
    }
    return {
      ...def,
      status: 'IDLE',
      statusText: 'Standby',
      latencyMs: 0,
      bytesFetched: 0,
      outcome: 'info',
    };
  });

  const totalTime = displaySteps.reduce((acc, s) => acc + (s.latencyMs || 0), 0);
  const totalBytes = displaySteps.reduce((acc, s) => acc + (s.bytesFetched || 0), 0);

  const activeDetail = selectedStep
    ? displaySteps.find((s) => s.step === selectedStep || s.id === selectedStep) || displaySteps[0]
    : null;

  return (
    <Card className="overflow-hidden border-slate-300 dark:border-zinc-800 shadow-xs print:hidden">
      {/* Top Header */}
      <div className="px-5 py-3.5 bg-slate-50/80 dark:bg-zinc-950/80 border-b border-slate-200 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/25">
            <Terminal className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold text-slate-900 dark:text-zinc-100 tracking-wide uppercase">
                Backend Crawl & Pipeline Telemetry
              </h3>
              {loading ? (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/25 animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" /> Live Telemetry
                </span>
              ) : (crawlTrace || []).length > 0 ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/25">
                  <CheckCircle2 className="w-3 h-3" /> 5/5 Steps Verified
                </span>
              ) : (
                <span className="text-[10px] text-slate-500 dark:text-zinc-500 font-mono">Ready to inspect</span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              Real-time HTTP statuses, response latencies, bot simulation, and fallback decisions.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {(totalTime > 0 || totalBytes > 0) && (
            <div className="hidden sm:flex items-center gap-2 text-[11px] font-mono text-slate-600 dark:text-zinc-400 bg-white dark:bg-zinc-900 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-800">
              <span>{totalTime} ms</span>
              <span>•</span>
              <span>{Math.round(totalBytes / 102.4) / 10} KB</span>
            </div>
          )}
          <button
            type="button"
            onClick={onToggle}
            className="text-xs text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200 flex items-center gap-1 px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            <span>{isOpen ? 'Collapse' : 'Inspect'}</span>
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="p-4 space-y-3 bg-white dark:bg-zinc-950/40">
          {/* Step Timeline Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            {displaySteps.map((step) => {
              const isSelected = activeDetail?.step === step.step;
              const isSuccess = step.status === 200 || step.status === 'Calculated';
              const isFetching = step.status === 'FETCHING';
              const isWarn = typeof step.status === 'number' && step.status !== 200 && step.status > 0;

              return (
                <div
                  key={step.step}
                  onClick={() => onSelectStep(isSelected ? null : step.step)}
                  className={`p-3 rounded-xl border transition-all cursor-pointer select-none text-left ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/10 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 dark:border-zinc-800/80 bg-slate-50/50 hover:bg-slate-100/70 dark:bg-zinc-900/30 dark:hover:bg-zinc-900/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1.5">
                    <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-zinc-500 uppercase tracking-wider">
                      Step {step.step}
                    </span>
                    {isFetching ? (
                      <span className="text-[10px] font-mono font-semibold text-amber-600 dark:text-amber-400 animate-pulse">
                        ● Live
                      </span>
                    ) : isSuccess ? (
                      <Badge tone="emerald">
                        <Check className="w-2.5 h-2.5" /> {step.statusText || '200'}
                      </Badge>
                    ) : isWarn ? (
                      <Badge tone="amber">{step.statusText || `${step.status}`}</Badge>
                    ) : (
                      <Badge tone="zinc">{step.statusText || 'Standby'}</Badge>
                    )}
                  </div>

                  <p className="text-xs font-semibold text-slate-800 dark:text-zinc-200 line-clamp-1">
                    {step.name}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                    {step.url}
                  </p>

                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-200/80 dark:border-zinc-800/60 text-[10px] font-mono text-slate-500 dark:text-zinc-500">
                    <span>{step.latencyMs ? `${step.latencyMs}ms` : '--'}</span>
                    <span>{step.bytesFetched ? `${step.bytesFetched}B` : '--'}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Expanded Step Detail Terminal Drawer */}
          {activeDetail && (
            <div className="mt-3 p-4 rounded-xl bg-slate-900 text-slate-100 dark:bg-zinc-950 border border-slate-800 dark:border-zinc-800/90 font-mono text-xs space-y-2 animate-in fade-in duration-200">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800 dark:border-zinc-800 text-[11px] text-slate-400">
                <div className="flex items-center gap-2">
                  <span className="text-indigo-400 font-bold">STEP {activeDetail.step}:</span>
                  <span className="text-slate-200 font-semibold">{activeDetail.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={activeDetail.status === 200 ? 'emerald' : 'amber'}>
                    HTTP {activeDetail.status} ({activeDetail.statusText})
                  </Badge>
                  <span>{activeDetail.latencyMs}ms</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-[11px] leading-relaxed">
                <div>
                  <p className="text-slate-400 uppercase text-[10px] tracking-wider mb-0.5">Target Endpoint & Method:</p>
                  <p className="text-emerald-400 truncate">{activeDetail.method || 'GET'} {activeDetail.url}</p>
                </div>
                <div>
                  <p className="text-slate-400 uppercase text-[10px] tracking-wider mb-0.5">User-Agent / Simulation:</p>
                  <p className="text-slate-300 truncate">{activeDetail.userAgent || 'Chrome 131 / Bot Simulator'}</p>
                </div>
              </div>

              <div>
                <p className="text-slate-400 uppercase text-[10px] tracking-wider mb-0.5">Telemetry Summary:</p>
                <p className="text-slate-200 bg-slate-800/80 dark:bg-zinc-900/80 p-2.5 rounded-lg border border-slate-700/60 dark:border-zinc-800">
                  {activeDetail.summary}
                </p>
              </div>

              {activeDetail.details && (
                <div className="pt-1">
                  <p className="text-slate-400 uppercase text-[10px] tracking-wider mb-1">Parsed Signal Payload:</p>
                  <pre className="bg-slate-950 p-3 rounded-lg border border-slate-800 text-slate-300 text-[10px] overflow-x-auto max-h-36 scrollbar-thin scrollbar-thumb-slate-700">
                    {JSON.stringify(activeDetail.details, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function BlockersAndGapsView({ blockers = [], onSendToAnalyst, onGenerateFix }) {
  const [severityFilter, setSeverityFilter] = useState('all');

  const filtered = (blockers || []).filter((b) => {
    if (severityFilter === 'critical') return b.severity === 'CRITICAL';
    if (severityFilter === 'moderate') return b.severity === 'MODERATE';
    if (severityFilter === 'enhancement') return b.severity === 'ENHANCEMENT';
    return true;
  });

  const criticalCount = (blockers || []).filter((b) => b.severity === 'CRITICAL').length;
  const moderateCount = (blockers || []).filter((b) => b.severity === 'MODERATE').length;
  const enhancementCount = (blockers || []).filter((b) => b.severity === 'ENHANCEMENT').length;
  const totalPotentialGain = (blockers || []).reduce((acc, b) => acc + (b.potentialGain || 0), 0);

  return (
    <div className="space-y-5">
      <Card className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-zinc-800/80">
          <div>
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
                Blockers & Opportunities Matrix
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Identified visibility barriers ranked by score deficit and algorithm impact.
            </p>
          </div>
          <Badge tone="rose" className="px-3 py-1.5 text-xs font-bold">
            +{totalPotentialGain} pts Total Potential Gain
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-4">
          {[
            { id: 'all', label: `All Issues (${(blockers || []).length})` },
            { id: 'critical', label: `Critical Deficits (${criticalCount})` },
            { id: 'moderate', label: `Moderate Gaps (${moderateCount})` },
            { id: 'enhancement', label: `Enhancements (${enhancementCount})` },
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setSeverityFilter(pill.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                severityFilter === pill.id
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </Card>

      <div className="space-y-3.5">
        {filtered.length === 0 ? (
          <Card>
            <EmptyState
              icon={CheckCircle2}
              title="No Blockers Detected"
              description="All checks passed with full scores under the selected filter."
            />
          </Card>
        ) : (
          filtered.map((item, idx) => {
            const isCrit = item.severity === 'CRITICAL';
            const isMod = item.severity === 'MODERATE';

            return (
              <Card key={idx} className="p-5 space-y-3" hover>
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={isCrit ? 'rose' : isMod ? 'amber' : 'sky'}>
                        {item.severity}
                      </Badge>
                      <Badge tone={item.category === 'seo' ? 'indigo' : item.category === 'technical-seo' ? 'violet' : item.category === 'aeo' ? 'sky' : 'emerald'}>
                        {item.category?.toUpperCase()}
                      </Badge>
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                        +{item.potentialGain} pts Potential Gain
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100 mt-1">
                      {item.name}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-mono font-bold text-slate-600 dark:text-zinc-400 bg-slate-100 dark:bg-zinc-800 px-2.5 py-1 rounded-lg">
                      {item.earnedPoints}/{item.maxPoints} pts
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-900/60 border border-slate-200 dark:border-zinc-800">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Current Page Evidence:
                    </p>
                    <p className="text-slate-700 dark:text-zinc-300 font-mono text-[11px] break-words">
                      {item.evidence}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-indigo-50/50 dark:bg-indigo-500/5 border border-indigo-200/80 dark:border-indigo-500/20">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
                      Recommended Fix:
                    </p>
                    <p className="text-slate-800 dark:text-zinc-200 text-[11px] leading-relaxed">
                      {item.recommendation}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onSendToAnalyst && onSendToAnalyst(item)}
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> Inspect in Analyst Queue
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onGenerateFix && onGenerateFix(item.category)}
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Generate Patch
                  </Button>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}

function AnalystApprovalQueueView({
  patches = [],
  onToggleStatus,
  analystRepo,
  setAnalystRepo,
  analystToken,
  setAnalystToken,
  onSignOff,
  stagingLoading,
  stagingResult,
  stagingError,
  onDeployPr,
  deployLoading,
  deployResult,
  deployError,
}) {
  const [diffOpenId, setDiffOpenId] = useState(null);

  const approvedCount = (patches || []).filter((p) => p.status === 'approved').length;
  const rejectedCount = (patches || []).filter((p) => p.status === 'rejected').length;
  const pendingCount = (patches || []).length - approvedCount - rejectedCount;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <Card className="p-6 relative overflow-hidden bg-gradient-to-r from-emerald-500/5 via-indigo-500/5 to-transparent">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25">
                <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                  Analyst Approval Queue
                  <Badge tone="emerald">Human-in-the-Loop Gate</Badge>
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Review detected gaps, inspect before/after diffs, and approve candidate patches. Staging to GitHub PR is locked until at least one patch is approved.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="emerald" className="px-3 py-1 text-xs">
              <CheckCircle2 className="w-3.5 h-3.5" /> {approvedCount} Approved
            </Badge>
            <Badge tone="amber" className="px-3 py-1 text-xs">
              <AlertTriangle className="w-3.5 h-3.5" /> {pendingCount} Pending
            </Badge>
            <Badge tone="zinc" className="px-3 py-1 text-xs">
              <XCircle className="w-3.5 h-3.5" /> {rejectedCount} Rejected
            </Badge>
          </div>
        </div>

        {/* GitHub Staging Config Bar */}
        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-zinc-800/80 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5">
            <Input
              label="GitHub Repository (owner/repo)"
              placeholder="e.g. Gokila-K2593/PulseA"
              value={analystRepo}
              onChange={(e) => setAnalystRepo(e.target.value)}
            />
          </div>
          <div className="md:col-span-4">
            <Input
              label="GitHub Personal Access Token"
              type="password"
              placeholder="ghp_... (or leave blank if in .env)"
              value={analystToken}
              onChange={(e) => setAnalystToken(e.target.value)}
            />
          </div>
          <div className="md:col-span-3">
            <Button
              variant={approvedCount > 0 ? 'primary' : 'secondary'}
              size="md"
              disabled={approvedCount === 0 || stagingLoading}
              onClick={onSignOff}
              className="w-full"
            >
              {stagingLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" /> Staging PR...
                </>
              ) : approvedCount > 0 ? (
                <>
                  <GitPullRequest className="w-4 h-4" /> Sign Off ({approvedCount} Patches)
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" /> Sign-Off Locked
                </>
              )}
            </Button>
          </div>
        </div>

        {stagingError && (
          <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 dark:bg-rose-500/10 dark:border-rose-500/25 dark:text-rose-400">
            <XCircle className="w-4 h-4 shrink-0" />
            <span>{stagingError}</span>
          </div>
        )}
      </Card>

      {/* Staged PR Confirmation Card */}
      {stagingResult && (
        <Card className="p-6 border-emerald-300 dark:border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-500/5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-500 text-white shadow-md shadow-emerald-500/20">
                <CheckCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                  Pull Request #{stagingResult.prNumber} Staged Successfully!
                  <Badge tone="emerald">Analyst Signed Off</Badge>
                </h3>
                <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">
                  Branch <code className="text-indigo-600 dark:text-indigo-400 font-mono font-semibold">{stagingResult.branchName}</code> created with {stagingResult.approvedCount} approved files.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {stagingResult.prUrl && (
                <a
                  href={stagingResult.prUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-zinc-900 text-slate-800 dark:text-zinc-200 border border-slate-200 dark:border-zinc-800 hover:border-slate-300 transition"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-indigo-500" /> View PR on GitHub
                </a>
              )}
              <Button
                variant="primary"
                size="md"
                onClick={onDeployPr}
                disabled={deployLoading || deployResult?.merged}
                className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500"
              >
                {deployLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Merging...
                  </>
                ) : deployResult?.merged ? (
                  <>
                    <Check className="w-4 h-4" /> Deployed Live
                  </>
                ) : (
                  <>
                    <GitMerge className="w-4 h-4" /> Merge PR to Deploy Live
                  </>
                )}
              </Button>
            </div>
          </div>

          {deployResult && (
            <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-emerald-200 dark:border-emerald-500/20 text-xs flex items-start gap-2.5 text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{deployResult.message}</p>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">Commit SHA: {deployResult.sha}</p>
              </div>
            </div>
          )}

          {deployError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 dark:bg-rose-500/10 dark:border-rose-500/25 dark:text-rose-400">
              <XCircle className="w-4 h-4 shrink-0" />
              <span>{deployError}</span>
            </div>
          )}
        </Card>
      )}

      {/* Candidate Patch Cards */}
      <div className="space-y-4">
        {(patches || []).map((patch) => {
          const isApproved = patch.status === 'approved';
          const isRejected = patch.status === 'rejected';
          const isDiffOpen = diffOpenId === patch.id;

          return (
            <Card
              key={patch.id}
              className={`p-5 transition-all ${
                isApproved
                  ? 'border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/20 dark:bg-emerald-500/5'
                  : isRejected
                  ? 'border-rose-200 dark:border-rose-500/20 bg-rose-50/10 opacity-70'
                  : 'border-slate-200 dark:border-zinc-800'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={patch.category?.toLowerCase().includes('seo') ? 'indigo' : patch.category?.toLowerCase().includes('aeo') ? 'sky' : 'emerald'}>
                      {patch.category || 'SEO'}
                    </Badge>
                    <Badge tone={patch.severity === 'critical' ? 'rose' : 'amber'}>
                      {patch.severity?.toUpperCase() || 'RECOMMENDED'}
                    </Badge>
                    {patch.impact && (
                      <span className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {patch.impact}
                      </span>
                    )}
                    {isApproved && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-md dark:bg-emerald-500/20 dark:text-emerald-300">
                        <Check className="w-3 h-3" /> APPROVED
                      </span>
                    )}
                    {isRejected && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-rose-700 bg-rose-100/80 px-2 py-0.5 rounded-md dark:bg-rose-500/20 dark:text-rose-300">
                        <XCircle className="w-3 h-3" /> REJECTED
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                    {patch.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                    {patch.explanation}
                  </p>

                  <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-zinc-500">
                    <FileCode2 className="w-3.5 h-3.5 text-slate-400" />
                    <span>Target: <code className="text-indigo-600 dark:text-indigo-400">{patch.targetFile}</code></span>
                  </div>
                </div>

                {/* Analyst Decision Buttons */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setDiffOpenId(isDiffOpen ? null : patch.id)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>{isDiffOpen ? 'Hide Diff' : 'Inspect Diff'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleStatus && onToggleStatus(patch.id, 'rejected')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                      isRejected
                        ? 'bg-rose-600 text-white'
                        : 'border border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10'
                    }`}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>{isRejected ? 'Rejected' : 'Reject'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleStatus && onToggleStatus(patch.id, 'approved')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                      isApproved
                        ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-500/20'
                        : 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-xs'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isApproved ? 'Approved ✓' : 'Approve'}</span>
                  </button>
                </div>
              </div>

              {/* Inspect Diff View */}
              {isDiffOpen && (
                <div className="mt-4 pt-4 border-t border-slate-200 dark:border-zinc-800/80 space-y-3">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wider">
                        <span>Current DOM / File (Before)</span>
                      </div>
                      <pre className="bg-slate-900 border border-slate-800 text-rose-300 dark:bg-zinc-950 dark:border-zinc-800 p-3.5 rounded-xl font-mono text-[11px] max-h-56 overflow-auto whitespace-pre-wrap">
                        {patch.currentSnippet || 'Missing / Not present in DOM'}
                      </pre>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                        <span>Analyst Proposed Patch (After)</span>
                      </div>
                      <pre className="bg-slate-900 border border-slate-800 text-emerald-300 dark:bg-zinc-950 dark:border-zinc-800 p-3.5 rounded-xl font-mono text-[11px] max-h-56 overflow-auto whitespace-pre-wrap">
                        {patch.fixedSnippet}
                      </pre>
                    </div>
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function GeoCitationCheckView({ geoCitation, onRunPromptTest }) {
  if (!geoCitation) {
    return (
      <Card>
        <EmptyState
          icon={MessageSquare}
          title="No GEO Citation Data Yet"
          description="Run a site audit to compute deterministic GEO citation authority and buyer-intent prompt readiness."
        />
      </Card>
    );
  }

  const {
    citationScore = 0,
    readinessLevel = 'Moderate',
    factDensity,
    llmCrawlerAccess,
    brandConsistency,
    hasLlmsTxt,
    citationHooks = [],
    recommendedPrompts = [],
    brandName,
  } = geoCitation;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <Card className="p-6 relative overflow-hidden bg-gradient-to-r from-emerald-500/10 via-sky-500/5 to-transparent">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex items-center gap-5">
            <ScoreRing score={citationScore} size={84} thickness={7} tone="emerald" />
            <div>
              <div className="flex items-center gap-2">
                <Badge tone="emerald">GEO Authority Pillar</Badge>
                <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
                  {readinessLevel} LLM Grounding Readiness
                </span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-zinc-100 mt-1">
                {brandName} GEO Citation Readiness
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Evaluates factual citability, entity clarity, and crawler accessibility for ChatGPT, Perplexity, and Gemini.
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* Signal Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard label="Fact Density" value={factDensity} icon={Calculator} tone="emerald" subtitle="Verifiable stats on page" />
        <MetricCard label="AI Bot Crawlers" value={llmCrawlerAccess} icon={Bot} tone="sky" subtitle="robots.txt permission" />
        <MetricCard label="Entity Clarity" value={brandConsistency} icon={Building2} tone="indigo" subtitle="Brand in H1/Title" />
        <MetricCard label="/llms.txt Manifest" value={hasLlmsTxt ? 'Detected' : 'Missing'} icon={FileCode2} tone={hasLlmsTxt ? 'emerald' : 'rose'} subtitle="llmstxt.org specification" />
      </div>

      {/* Extracted Citation Hooks */}
      {(citationHooks || []).length > 0 && (
        <Card className="p-6 space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-zinc-800/80">
            <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-500" />
              Extracted Factual Citation Hooks
            </h3>
            <Badge tone="zinc">{(citationHooks || []).length} Hooks</Badge>
          </div>
          <div className="space-y-2.5">
            {(citationHooks || []).map((quote, idx) => (
              <blockquote
                key={idx}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-900/50 border border-slate-200 dark:border-zinc-800 text-xs text-slate-700 dark:text-zinc-300 font-serif italic border-l-4 border-l-emerald-500"
              >
                &ldquo;{quote}&rdquo;
              </blockquote>
            ))}
          </div>
        </Card>
      )}

      {/* Recommended Buyer-Intent Test Prompts */}
      {(recommendedPrompts || []).length > 0 && (
        <Card className="p-6 space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-zinc-800/80">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-indigo-500" />
                Buyer-Intent Verification Prompts
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Test whether AI models cite {brandName} when queried with these high-intent prompts.
              </p>
            </div>
          </div>
          <div className="space-y-2">
            {(recommendedPrompts || []).map((prompt, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-900/50 border border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs"
              >
                <span className="font-medium text-slate-800 dark:text-zinc-200 font-sans">
                  &ldquo;{prompt}&rdquo;
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onRunPromptTest && onRunPromptTest(prompt)}
                  className="shrink-0"
                >
                  <Play className="w-3.5 h-3.5 text-indigo-500" /> Test in AI Engine
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function Card({ children, className = '', hover = false }) {
  return (
    <div className={`relative bg-white dark:bg-zinc-900/40 border border-slate-200/90 dark:border-zinc-800/70 rounded-2xl shadow-xs dark:shadow-none backdrop-blur-sm ${hover ? 'hover:border-slate-300 dark:hover:border-zinc-700/80 hover:shadow-md dark:hover:bg-zinc-900/60 transition-all duration-300' : ''} ${className}`}>
      {children}
    </div>
  );
}

function Badge({ children, tone = 'zinc', className = '' }) {
  const tones = {
    zinc: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-zinc-800/80 dark:text-zinc-300 dark:border-zinc-700/60',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/25',
    sky: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/10 dark:text-sky-400 dark:border-sky-500/25',
    amber: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/25',
    rose: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/25',
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-400 dark:border-indigo-500/25',
    violet: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/10 dark:text-violet-400 dark:border-violet-500/25',
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-medium border ${tones[tone] || tones.zinc} ${className}`}>
      {children}
    </span>
  );
}

function Button({ children, variant = 'primary', size = 'md', className = '', ...props }) {
  const variants = {
    primary: 'bg-gradient-to-b from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white shadow-sm shadow-indigo-500/20 hover:shadow-md dark:from-indigo-500 dark:to-indigo-600',
    secondary: 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200/90 dark:bg-zinc-800/80 dark:hover:bg-zinc-700/80 dark:text-zinc-200 dark:border-zinc-700/60',
    ghost: 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-zinc-400 dark:hover:text-zinc-200 dark:hover:bg-zinc-800/60',
    danger: 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 dark:text-rose-400 dark:border-rose-500/25',
  };
  const sizes = { sm: 'h-8 px-3 text-xs rounded-lg', md: 'h-10 px-4 text-sm rounded-xl', icon: 'h-9 w-9 rounded-lg p-0' };
  return (
    <button className={`inline-flex items-center justify-center gap-2 font-medium transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${variants[variant]} ${sizes[size]} ${className}`} {...props}>
      {children}
    </button>
  );
}

function Input({ label, className = '', ...props }) {
  return (
    <div className={className}>
      {label && <label className="block text-xs font-medium text-slate-700 dark:text-zinc-400 mb-2">{label}</label>}
      <input className="w-full h-11 bg-slate-50/70 hover:bg-slate-50 focus:bg-white dark:bg-zinc-950/60 border border-slate-200 dark:border-zinc-800/80 rounded-xl px-4 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 transition-all" {...props} />
    </div>
  );
}

function CodeBlock({ code, language, onCopy, onDownload, filename, copied, maxH = 'max-h-80' }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Badge tone="indigo">{language}</Badge>
        <div className="flex gap-3 print:hidden">
          {onDownload && (
            <button onClick={() => onDownload(filename, code)} className="text-xs text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-100 flex items-center gap-1 transition cursor-pointer">
              <Download className="w-3.5 h-3.5" /> Download
            </button>
          )}
          {onCopy && (
            <button onClick={() => onCopy(code)} className="text-xs text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 flex items-center gap-1 transition cursor-pointer">
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          )}
        </div>
      </div>
      <pre className={`bg-slate-900 border border-slate-800 dark:bg-zinc-950 dark:border-zinc-800/80 rounded-xl p-4 text-xs font-mono text-slate-100 dark:text-zinc-300 overflow-auto whitespace-pre-wrap ${maxH} scrollbar-thin scrollbar-thumb-slate-700 dark:scrollbar-thumb-zinc-700/80`}>
        {code}
      </pre>
    </div>
  );
}

function EmptyState({ icon: Icon, title, description }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center px-6">
      <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-gradient-to-b dark:from-zinc-800/80 dark:to-zinc-900/80 border border-slate-200 dark:border-zinc-800 flex items-center justify-center mb-4 shadow-xs dark:shadow-inner">
        <Icon className="w-6 h-6 text-slate-400 dark:text-zinc-500" />
      </div>
      <h3 className="text-sm font-semibold text-slate-800 dark:text-zinc-200">{title}</h3>
      <p className="text-xs text-slate-500 dark:text-zinc-500 mt-1.5 max-w-sm leading-relaxed">{description}</p>
    </div>
  );
}

function MetricCard({ label, value, suffix, icon: Icon, tone = 'zinc', subtitle }) {
  const t = TONES[tone] || TONES.indigo;
  return (
    <Card className="p-5" hover>
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-500 uppercase tracking-wider">{label}</p>
          <div className="flex items-baseline gap-1 mt-2">
            <span className={`text-3xl font-black tabular-nums ${tone === 'zinc' ? 'text-slate-900 dark:text-zinc-100' : t.text}`}>{value}</span>
            {suffix && <span className="text-xs font-mono text-slate-400 dark:text-zinc-600">{suffix}</span>}
          </div>
          {subtitle && <p className="text-[11px] text-slate-500 dark:text-zinc-500 mt-1">{subtitle}</p>}
        </div>
        <div className={`p-2 rounded-lg ${t.soft} border ${t.border}`}>
          <Icon className={`w-4 h-4 ${t.text}`} />
        </div>
      </div>
    </Card>
  );
}

// ==================== TRIFECTA AI GUIDE ASSISTANT ====================

function parseAssistantMessage(text, switchTab) {
  if (!text) return null;

  const navRegex = /\[NAV:([a-zA-Z0-9_-]+):([^\]]+)\]/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = navRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({
        type: 'text',
        content: text.slice(lastIndex, match.index),
      });
    }
    parts.push({
      type: 'nav',
      tabId: match[1],
      label: match[2],
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push({
      type: 'text',
      content: text.slice(lastIndex),
    });
  }

  return (
    <div className="space-y-2">
      {parts.map((part, idx) => {
        if (part.type === 'nav') {
          return (
            <button
              key={idx}
              type="button"
              onClick={() => switchTab(part.tabId)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 my-1 mr-1.5 rounded-lg text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:hover:bg-indigo-900/80 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition shadow-xs cursor-pointer"
            >
              <ArrowRight className="w-3 h-3 text-indigo-500" />
              <span>{part.label}</span>
            </button>
          );
        }

        const lines = part.content.split('\n');
        return (
          <div key={idx} className="space-y-1">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lIdx} className="h-1" />;
              const isBullet = trimmed.startsWith('•') || trimmed.startsWith('-');
              const cleanLine = isBullet ? line.replace(/^[\s•-]+/, '').trim() : line;

              const tokens = cleanLine.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
              const renderedTokens = tokens.map((token, tIdx) => {
                if (token.startsWith('**') && token.endsWith('**')) {
                  return (
                    <strong key={tIdx} className="font-semibold text-slate-900 dark:text-zinc-100">
                      {token.slice(2, -2)}
                    </strong>
                  );
                }
                if (token.startsWith('`') && token.endsWith('`')) {
                  return (
                    <code key={tIdx} className="font-mono text-[11px] px-1 py-0.5 rounded bg-slate-200/80 dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400">
                      {token.slice(1, -1)}
                    </code>
                  );
                }
                return token;
              });

              return (
                <div key={lIdx} className={isBullet ? 'pl-3 relative before:content-["•"] before:absolute before:left-0 before:text-indigo-500 text-slate-700 dark:text-zinc-300' : 'text-slate-700 dark:text-zinc-300'}>
                  {renderedTokens}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function AppAssistant({
  activeWorkspace,
  activeProject,
  activeTab,
  auditPillarTab,
  auditResult,
  aiEngine,
  switchTab,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content: "👋 Hello! I'm your **Trifecta AI Guide**. I'm connected to your active screen, scores, crawl telemetry, and fixes.\n\nAsk me anything about On-Page SEO, Technical SEO, AEO, GEO, or how to use any feature in Trifecta!\n\n[NAV:audit:Open Site Audit] [NAV:gaps:View Blockers & Gaps]",
      timestamp: 'Just now',
    },
  ]);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  // Context-aware dynamic prompt chips
  const dynamicChips = useMemo(() => {
    const chips = [];
    if (activeTab === 'battle') {
      chips.push("How do I win this Competitor Duel?");
      chips.push("Explain the 4-axis radar chart");
      chips.push("How is points share calculated?");
    } else if (activeTab === 'sov' || activeTab === 'geo-sov') {
      chips.push("How do I boost AI Share of Voice?");
      chips.push("Which buyer-intent prompts work best?");
      chips.push("Explain Citation Leaderboard");
    } else if (activeTab === 'fixer' || activeTab === 'analyst-queue') {
      chips.push("How does Analyst Approval work?");
      chips.push("How do I stage a GitHub PR?");
      chips.push("What files does the fixer generate?");
    } else if (activeTab === 'geo' || activeTab === 'geo-citation') {
      chips.push("How do I boost my GEO score?");
      chips.push("What is /llms.txt and why is it needed?");
      chips.push("Explain CSR indexing risk for LLMs");
    } else if (activeTab === 'aeo') {
      chips.push("How do I score 100 in AEO?");
      chips.push("Which JSON-LD schemas should I add?");
      chips.push("What are 40-60 word direct answers?");
    } else if (activeTab === 'technical-seo') {
      chips.push("Explain Technical SEO scoring");
      chips.push("How do robots.txt bot rules work?");
      chips.push("Why is root /sitemap.xml required?");
    } else if (auditResult?.blockersAndGaps?.length > 0) {
      chips.push("Explain my current blockers");
      chips.push("How do I fix technical SEO issues?");
      chips.push("How does Auto-Fix & GitHub PR work?");
      chips.push("How do I add a project once?");
    } else {
      chips.push("How do I add a project once?");
      chips.push("What are the 4 Trifecta pillars?");
      chips.push("Explain On-Page vs Technical SEO");
      chips.push("How do I boost my GEO score?");
    }
    return chips.slice(0, 4);
  }, [activeTab, auditResult]);

  const handleSendMessage = async (textToSend) => {
    const userText = (textToSend || input).trim();
    if (!userText || isLoading) return;

    setInput('');
    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: userText,
      timestamp: 'Just now',
    };

    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setIsLoading(true);

    try {
      const appContext = {
        workspaceName: activeWorkspace?.name || 'Default Workspace',
        workspaceId: activeWorkspace?.id || '',
        brandName: activeProject?.brandName || activeProject?.name || '',
        projectUrl: activeProject?.url || (activeProject?.domain ? `https://${activeProject.domain}` : ''),
        currentTab: activeTab,
        currentPillarTab: auditPillarTab,
        scores: auditResult?.scores || null,
        overallScore: auditResult?.overallScore || auditResult?.scores?.overallScore || null,
        topBlockers: (auditResult?.blockersAndGaps || []).slice(0, 5),
        pendingPatchesCount: Array.isArray(auditResult?.analystQueue)
          ? auditResult.analystQueue.filter((p) => !p.approved).length
          : 0,
        hasLlmsTxt: auditResult?.report?.hasLlmsTxt ?? null,
      };

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newHistory.map((m) => ({ role: m.role, content: m.content })),
          appContext,
          aiEngine,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to get AI response');

      const botMsg = {
        id: `bot-${Date.now()}`,
        role: 'assistant',
        content: data.content,
        modelUsed: data.modelUsed,
        providerUsed: data.providerUsed,
        timestamp: 'Just now',
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      console.error('Chat error:', err);
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-err-${Date.now()}`,
          role: 'assistant',
          content: `I encountered an issue connecting to the AI provider (${err.message}). You can still use quick navigation:\n\n[NAV:audit:Open Site Audit] [NAV:gaps:View Blockers & Gaps] [NAV:fixer:Open Auto Tech Fixer]`,
          timestamp: 'Just now',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearChat = () => {
    setMessages([
      {
        id: 'welcome-reset',
        role: 'assistant',
        content: "Chat cleared! How can I help you optimize your search or generative engine visibility?\n\n[NAV:audit:Open Site Audit] [NAV:fixer:Open Auto Tech Fixer]",
        timestamp: 'Just now',
      },
    ]);
  };

  return (
    <div className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-50 print:hidden">
      {!isOpen ? (
        <button
          onClick={() => setIsOpen(true)}
          className="group flex items-center gap-2.5 px-4 py-3 bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-full shadow-xl hover:shadow-indigo-500/30 transition-all duration-200 cursor-pointer border border-indigo-400/30 active:scale-95 hover:scale-105"
          title="Ask Trifecta Guide AI"
        >
          <div className="relative">
            <Sparkles className="w-5 h-5 text-indigo-200 transition-transform group-hover:rotate-12" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-white dark:ring-zinc-900 animate-pulse" />
          </div>
          <span className="text-xs font-bold tracking-wide">Ask Trifecta Guide</span>
        </button>
      ) : (
        <div className="w-[calc(100vw-2rem)] sm:w-[390px] h-[540px] max-h-[82vh] bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-slate-200/90 dark:border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-900 dark:text-zinc-100 transition-all duration-200 animate-in fade-in slide-in-from-bottom-4">
          {/* Header */}
          <div className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-700 text-white p-3.5 flex items-center justify-between shrink-0 select-none">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-1.5 rounded-xl bg-white/15 backdrop-blur border border-white/20">
                <Sparkles className="w-4 h-4 text-indigo-100" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-bold tracking-wide truncate">Trifecta AI Guide</h3>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-indigo-700 animate-pulse" />
                </div>
                <p className="text-[10px] text-indigo-100/80 truncate">
                  {activeProject ? `Context: ${activeProject.brandName || activeProject.name}` : `Tab: ${activeTab.toUpperCase()}`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleClearChat}
                className="p-1.5 text-indigo-200 hover:text-white hover:bg-white/10 rounded-lg transition cursor-pointer"
                title="Clear Chat"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-indigo-200 hover:text-white hover:bg-white/10 rounded-lg transition cursor-pointer"
                title="Close Guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs leading-relaxed scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-zinc-700">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 ${
                      isUser
                        ? 'bg-indigo-600 text-white rounded-tr-xs shadow-xs'
                        : 'bg-slate-100 dark:bg-zinc-800/85 text-slate-800 dark:text-zinc-200 rounded-tl-xs border border-slate-200/70 dark:border-zinc-700/60 shadow-xs'
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    ) : (
                      parseAssistantMessage(msg.content, switchTab)
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 px-1 text-[10px] text-slate-400 dark:text-zinc-500">
                    <span>{msg.timestamp}</span>
                    {msg.modelUsed && <span>• {msg.modelUsed}</span>}
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex items-start gap-2 max-w-[85%] bg-slate-100 dark:bg-zinc-800/85 rounded-2xl rounded-tl-xs px-3.5 py-2.5 border border-slate-200/70 dark:border-zinc-700/60">
                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping" />
                <span className="text-xs text-slate-500 dark:text-zinc-400">Analyzing live Trifecta telemetry...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Dynamic Quick Prompt Chips */}
          <div className="px-3 pt-2 pb-1 border-t border-slate-100 dark:border-zinc-800/80 bg-slate-50/60 dark:bg-zinc-950/40 shrink-0">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {dynamicChips.map((chip, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSendMessage(chip)}
                  disabled={isLoading}
                  className="shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-full bg-white dark:bg-zinc-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-600 dark:hover:text-indigo-300 text-slate-600 dark:text-zinc-300 border border-slate-200/80 dark:border-zinc-700 transition shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="p-3 border-t border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 shrink-0 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything about SEO, AEO, GEO..."
              disabled={isLoading}
              className="flex-1 h-9 px-3 text-xs bg-slate-50 hover:bg-slate-50 focus:bg-white dark:bg-zinc-950 dark:focus:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
            />
            <Button
              type="submit"
              variant="primary"
              size="icon"
              disabled={isLoading || !input.trim()}
              className="w-9 h-9 shrink-0 rounded-xl"
              title="Send Message"
            >
              <Send className="w-3.5 h-3.5" />
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}

// ==================== MAIN ====================

export default function Home() {
  const [theme, setTheme] = useState('light');
  const [activeTab, setActiveTab] = useState('audit');
  const [auditPillarTab, setAuditPillarTab] = useState('overview'); // 'overview' | 'seo' | 'technical-seo' | 'aeo' | 'geo'
  const [error, setError] = useState('');
  const [selectedAiEngine, setSelectedAiEngine] = useState('auto'); // 'auto' | 'google' | 'openai' | 'anthropic' | 'groq'
  const [isEnginePopoverOpen, setIsEnginePopoverOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('trifecta-theme');
      if (saved === 'dark') {
        setTheme('dark');
        document.documentElement.classList.add('dark');
      } else {
        setTheme('light');
        document.documentElement.classList.remove('dark');
      }
    } catch (_) {}
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem('trifecta-theme', next);
    } catch (_) {}
    if (next === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  // Module 1
  const [auditUrl, setAuditUrl] = useState('');
  const [brandNameInput, setBrandNameInput] = useState('');
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditResult, setAuditResult] = useState(null);
  const [breakdownCategory, setBreakdownCategory] = useState('all');
  const [multiCrawlLoading, setMultiCrawlLoading] = useState(false);
  const [multiCrawlResults, setMultiCrawlResults] = useState(null);
  const [fixLoading, setFixLoading] = useState(false);
  const [generatedFixes, setGeneratedFixes] = useState(null);
  const [copiedField, setCopiedField] = useState('');

  // Module 1B
  const [fixerUrl, setFixerUrl] = useState('');
  const [fixerBrand, setFixerBrand] = useState('');
  const [fixerRepo, setFixerRepo] = useState('');
  const [fixerToken, setFixerToken] = useState('');
  const [fixerLoading, setFixerLoading] = useState(false);
  const [fixerResult, setFixerResult] = useState(null);
  const [fixerCodeMode, setFixerCodeMode] = useState('html');
  const [deployLoading, setDeployLoading] = useState(false);
  const [deployResult, setDeployResult] = useState(null);
  const [deployError, setDeployError] = useState('');

  // Module 2
  const [xrayUrl, setXrayUrl] = useState('');
  const [xrayLoading, setXrayLoading] = useState(false);
  const [xrayResult, setXrayResult] = useState(null);
  const [robotsPolicyMode, setRobotsPolicyMode] = useState('search-only');

  // Module 3
  const [sitemapInputUrl, setSitemapInputUrl] = useState('');
  const [sitemapLoading, setSitemapLoading] = useState(false);
  const [sitemapResult, setSitemapResult] = useState(null);
  const [sitemapSearchFilter, setSitemapSearchFilter] = useState('');
  const [sitemapSourceFilter, setSitemapSourceFilter] = useState('all');

  // Module 4
  const [myBattleUrl, setMyBattleUrl] = useState('');
  const [rivalBattleUrl, setRivalBattleUrl] = useState('');
  const [battleLoading, setBattleLoading] = useState(false);
  const [battleResult, setBattleResult] = useState(null);
  const [duelGapFilter, setDuelGapFilter] = useState('all');

  // Module 5
  const [geoBrand, setGeoBrand] = useState('');
  const [geoDomain, setGeoDomain] = useState('');
  const [geoPromptsInput, setGeoPromptsInput] = useState('');
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoProgress, setGeoProgress] = useState('');
  const [geoBatchResult, setGeoBatchResult] = useState(null);

  // Module 6
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('all');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [expandedItems, setExpandedItems] = useState({});
  const [deletingId, setDeletingId] = useState('');

  // Telemetry & Analyst Approval Pipeline state
  const [crawlTrace, setCrawlTrace] = useState([]);
  const [liveCrawlStep, setLiveCrawlStep] = useState(0);
  const [crawlInspectorOpen, setCrawlInspectorOpen] = useState(true);
  const [selectedTraceStep, setSelectedTraceStep] = useState(null);
  const [analystPatches, setAnalystPatches] = useState([]);
  const [analystRepo, setAnalystRepo] = useState('suhitha2004/seo-aeo-geo-app');
  const [analystToken, setAnalystToken] = useState('');
  const [analystStagingLoading, setAnalystStagingLoading] = useState(false);
  const [analystStagingResult, setAnalystStagingResult] = useState(null);
  const [analystStagingError, setAnalystStagingError] = useState('');
  const [analystDeployLoading, setAnalystDeployLoading] = useState(false);
  const [analystDeployResult, setAnalystDeployResult] = useState(null);
  const [analystDeployError, setAnalystDeployError] = useState('');

  // Multi-Tenant Workspaces & Persistent Project Registry
  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspace, setActiveWorkspace] = useState(null);
  const [workspaceProjects, setWorkspaceProjects] = useState([]);
  const [activeProjectId, setActiveProjectId] = useState('');
  const [activeProject, setActiveProject] = useState(null);
  const [isProjectsLoading, setIsProjectsLoading] = useState(false);

  // Modals
  const [isNewWorkspaceModalOpen, setIsNewWorkspaceModalOpen] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [isNewProjectModalOpen, setIsNewProjectModalOpen] = useState(false);
  const [newProjectUrl, setNewProjectUrl] = useState('');
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectBrand, setNewProjectBrand] = useState('');
  const [newProjectRepo, setNewProjectRepo] = useState('');
  const [newProjectRunAudit, setNewProjectRunAudit] = useState(true);
  const [isSavingProject, setIsSavingProject] = useState(false);
  const [projectModalError, setProjectModalError] = useState('');

  // Handlers
  const fetchWorkspacesAndProjects = async (targetWsId = '') => {
    setIsProjectsLoading(true);
    try {
      const url = targetWsId ? `/api/projects?workspaceId=${encodeURIComponent(targetWsId)}` : '/api/projects';
      const res = await fetch(url);
      const data = await res.json();
      if (res.ok && data.workspaces) {
        setWorkspaces(data.workspaces);
        setActiveWorkspace(data.activeWorkspace);
        setWorkspaceProjects(data.projects || []);

        if (data.projects && data.projects.length > 0) {
          const matched = data.projects.find((p) => p.id === activeProjectId);
          if (matched) {
            selectProject(matched);
          }
        }
      }
    } catch (err) {
      console.error('Failed to load workspaces:', err);
    } finally {
      setIsProjectsLoading(false);
    }
  };

  const fetchHistory = async (targetWsId = '') => {
    setHistoryLoading(true);
    try {
      const wsId = targetWsId || activeWorkspace?.id;
      const url = wsId && wsId !== 'all' ? `/api/history?workspaceId=${encodeURIComponent(wsId)}` : '/api/history';
      const res = await fetch(url);
      const data = await res.json();
      if (res.ok && data.projects) setProjects(data.projects);
    } catch (err) { console.error(err); }
    finally { setHistoryLoading(false); }
  };

  useEffect(() => {
    fetchWorkspacesAndProjects();
    fetchHistory();
  }, []);

  const selectProject = (project, autoSwitchToAudit = false) => {
    if (!project) {
      setActiveProjectId('');
      setActiveProject(null);
      return;
    }
    setActiveProjectId(project.id);
    setActiveProject(project);

    const projectUrl = project.url || (project.domain ? (project.domain.startsWith('http') ? project.domain : `https://${project.domain}`) : '');
    const projectBrand = project.brandName || project.name || '';
    const projectRepo = project.githubRepo || '';

    // 1. Populate URL inputs across all modules
    setAuditUrl(projectUrl);
    setBrandNameInput(projectBrand);
    setFixerUrl(projectUrl);
    setFixerBrand(projectBrand);
    if (projectRepo) {
      setFixerRepo(projectRepo);
      setAnalystRepo(projectRepo);
    }
    setXrayUrl(projectUrl);
    setSitemapInputUrl(projectUrl);
    setGeoBrand(projectBrand);
    setGeoDomain(projectUrl);

    // 2. Hydrate Audit Tab with latest saved audit data if available
    if (project.latestAudit) {
      const la = project.latestAudit;
      setAuditResult({
        report: la,
        scores: la.scores || {
          seoScore: la.seoScore,
          technicalSeoScore: la.technicalSeoScore ?? 0,
          aeoScore: la.aeoScore,
          geoScore: la.geoScore,
          overallScore: la.overallScore || Math.round(la.seoScore * 0.25 + (la.technicalSeoScore ?? 0) * 0.25 + la.aeoScore * 0.25 + la.geoScore * 0.25),
        },
        overallScore: la.overallScore || Math.round(la.seoScore * 0.25 + (la.technicalSeoScore ?? 0) * 0.25 + la.aeoScore * 0.25 + la.geoScore * 0.25),
        technicalSeoScore: la.technicalSeoScore ?? 0,
        scoreBreakdown: la.scoreBreakdown || [],
        blockersAndGaps: la.blockers || [],
        crawlTrace: la.crawlTrace || [],
        analystQueue: la.analystQueue || [],
        geoCitationCheck: la.geoCitationCheck || null,
        url: la.url || projectUrl,
        inferredBrand: projectBrand,
      });

      if (Array.isArray(la.crawlTrace) && la.crawlTrace.length > 0) {
        setCrawlTrace(la.crawlTrace);
      } else {
        setCrawlTrace([]);
      }
      if (Array.isArray(la.analystQueue) && la.analystQueue.length > 0) {
        setAnalystPatches(la.analystQueue);
      } else {
        setAnalystPatches([]);
      }
      if (Array.isArray(la.geoCitationCheck?.recommendedPrompts) && la.geoCitationCheck.recommendedPrompts.length > 0) {
        setGeoPromptsInput(la.geoCitationCheck.recommendedPrompts.join('\n'));
      }
    } else {
      setAuditResult(null);
      setCrawlTrace([]);
      setAnalystPatches([]);
    }

    if (autoSwitchToAudit) {
      switchTab('audit');
    }
  };

  const handleCreateWorkspace = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!newWorkspaceName.trim()) return;
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create-workspace', name: newWorkspaceName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create workspace');
      setNewWorkspaceName('');
      setIsNewWorkspaceModalOpen(false);
      await fetchWorkspacesAndProjects(data.workspace?.id);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSaveProjectOnce = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!newProjectUrl.trim()) return;
    setIsSavingProject(true);
    setProjectModalError('');
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId: activeWorkspace?.id,
          url: newProjectUrl.trim(),
          name: newProjectName.trim(),
          brandName: newProjectBrand.trim(),
          githubRepo: newProjectRepo.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save project');

      const savedProj = data.project;
      setIsNewProjectModalOpen(false);
      setNewProjectUrl('');
      setNewProjectName('');
      setNewProjectBrand('');
      setNewProjectRepo('');

      await fetchWorkspacesAndProjects(activeWorkspace?.id);
      selectProject(savedProj, true);

      // If requested, trigger audit immediately
      if (newProjectRunAudit) {
        await runAuditForUrl(savedProj.url || newProjectUrl.trim(), savedProj.brandName || newProjectBrand.trim(), activeWorkspace?.id, savedProj.githubRepo);
        await fetchWorkspacesAndProjects(activeWorkspace?.id);
      }
    } catch (err) {
      setProjectModalError(err.message);
    } finally {
      setIsSavingProject(false);
    }
  };

  const handleReAuditActiveProject = async () => {
    if (!activeProject) return;
    const projectUrl = activeProject.url || (activeProject.domain ? (activeProject.domain.startsWith('http') ? activeProject.domain : `https://${activeProject.domain}`) : auditUrl);
    const brand = activeProject.brandName || activeProject.name || brandNameInput;
    switchTab('audit');
    await runAuditForUrl(projectUrl, brand, activeWorkspace?.id, activeProject.githubRepo || fixerRepo);
  };

  const toggleExpand = (id) => setExpandedItems((p) => ({ ...p, [id]: !p[id] }));

  const handleCopy = (text, fieldName) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(''), 2000);
  };

  const handleDownloadFile = (filename, content, mimeType = 'text/plain') => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = filename; link.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteRecord = async (id, type, label) => {
    if (!window.confirm(`Delete this ${label} permanently?`)) return;
    setDeletingId(id); setError('');
    try {
      const res = await fetch(`/api/history/${id}?type=${type}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      if (type === 'project' && selectedProjectId === id) setSelectedProjectId('all');
      await fetchHistory();
      await fetchWorkspacesAndProjects(activeWorkspace?.id);
    } catch (err) { setError(err.message); }
    finally { setDeletingId(''); }
  };

  const handleExportProjectMarkdown = (project) => {
    const lines = [
      `# SEO • AEO • GEO Report: ${project.brandName}`,
      `- **Domain:** ${project.domain}`,
      `- **Generated:** ${new Date().toLocaleString()}`,
      '',
      `## Saved Site Audits (${project.audits.length})`,
    ];
    if (project.audits.length === 0) lines.push('_No site audits recorded yet._');
    else project.audits.forEach((a, idx) => {
      lines.push(
        `### ${idx + 1}. ${a.url} (${new Date(a.createdAt).toLocaleDateString()})`,
        `- **SEO:** ${a.seoScore}/100 | **AEO:** ${a.aeoScore}/100 | **GEO:** ${a.geoScore}/100`,
        `- **llms.txt:** ${a.hasLlmsTxt ? 'Yes' : 'No'}`,
        `- **Schemas:** ${a.schemaTypes?.length ? a.schemaTypes.join(', ') : 'None'}`,
        ''
      );
      if (Array.isArray(a.issues) && a.issues.length > 0) {
        lines.push('**Diagnostics:**');
        a.issues.forEach((iss) => {
          if (typeof iss === 'string') lines.push(`- ${iss}`);
          else lines.push(`- [${(iss.status || iss.severity || 'info').toUpperCase()}] **${iss.check || iss.title || iss.message || 'Check'}**: ${iss.detail || iss.description || ''}`);
        });
        lines.push('');
      }
    });
    lines.push(`## GEO Citation Checks (${project.geoChecks.length})`);
    if (project.geoChecks.length === 0) lines.push('_No GEO citation checks recorded yet._');
    else project.geoChecks.forEach((c, idx) => {
      lines.push(
        `### ${idx + 1}. Prompt: "${c.prompt}"`,
        `- **Date:** ${new Date(c.createdAt).toLocaleString()}`,
        `- **Provider:** ${c.llmProvider || 'Gemini 3.8 Flash'}`,
        `- **Brand Mentioned:** ${c.brandMentioned ? 'Yes' : 'No'}`,
        `- **Sentiment:** ${c.sentiment || 'Neutral'}`,
        c.citedUrls?.length ? `- **Cited URLs:** ${c.citedUrls.join(', ')}` : '',
        '', '**Raw Response:**', '```text', c.rawResponse || '', '```', ''
      );
    });
    handleDownloadFile(`${project.domain.replace(/[^a-z0-9.-]/gi, '_')}-report.md`, lines.filter(Boolean).join('\n'), 'text/markdown');
  };

  useEffect(() => {
    if (!auditLoading) return;
    setLiveCrawlStep(0);
    const interval = setInterval(() => {
      setLiveCrawlStep((prev) => (prev < 4 ? prev + 1 : prev));
    }, 850);
    return () => clearInterval(interval);
  }, [auditLoading]);

  const runAuditForUrl = async (targetUrl, brand = '', wsId = '', ghRepo = '') => {
    setError(''); setAuditLoading(true); setAuditResult(null);
    setMultiCrawlResults(null); setGeneratedFixes(null);
    setCrawlTrace([]); setSelectedTraceStep(null);
    setAnalystStagingResult(null); setAnalystStagingError('');
    setAnalystDeployResult(null); setAnalystDeployError('');
    const normalizedUrl = /^https?:\/\//i.test(targetUrl.trim()) ? targetUrl.trim() : `https://${targetUrl.trim()}`;
    const effectiveWsId = wsId || activeWorkspace?.id || 'default-workspace';
    try {
      const res = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: normalizedUrl,
          brandName: brand,
          aiProvider: selectedAiEngine,
          workspaceId: effectiveWsId,
          githubRepo: ghRepo || activeProject?.githubRepo || fixerRepo,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Audit failed');
      setAuditResult(data);
      if (Array.isArray(data.crawlTrace)) setCrawlTrace(data.crawlTrace);
      if (Array.isArray(data.analystQueue)) setAnalystPatches(data.analystQueue);
      const effectiveBrand = brand.trim() || data.inferredBrand || '';
      if (!brand.trim() && data.inferredBrand) {
        setBrandNameInput(data.inferredBrand);
      }
      // Auto-populate other views and modules with zero extra clicks
      setFixerUrl(normalizedUrl);
      setFixerBrand(effectiveBrand);
      setXrayUrl(normalizedUrl);
      setSitemapInputUrl(normalizedUrl);
      setGeoBrand(effectiveBrand);
      setGeoDomain(normalizedUrl);
      if (Array.isArray(data.geoCitationCheck?.recommendedPrompts) && data.geoCitationCheck.recommendedPrompts.length > 0) {
        setGeoPromptsInput(data.geoCitationCheck.recommendedPrompts.join('\n'));
      }
      fetchHistory(effectiveWsId);
      fetchWorkspacesAndProjects(effectiveWsId);
      if (data.project) {
        setActiveProjectId(data.project.id);
        setActiveProject(data.project);
      }
    } catch (err) { setError(err.message); }
    finally { setAuditLoading(false); }
  };

  const handleTogglePatchStatus = (patchId, newStatus) => {
    setAnalystPatches((prev) =>
      prev.map((p) => (p.id === patchId ? { ...p, status: newStatus } : p))
    );
  };

  const handleAnalystSignOff = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const approved = analystPatches.filter((p) => p.status === 'approved');
    if (approved.length === 0) {
      setAnalystStagingError('Please approve at least one patch before staging to GitHub.');
      return;
    }
    setAnalystStagingLoading(true);
    setAnalystStagingError('');
    setAnalystStagingResult(null);
    try {
      const norm = normalizeGithubRepo(analystRepo.trim());
      const repoPayload = norm ? norm.fullName : analystRepo.trim();
      const res = await fetch('/api/tech-fixer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: auditUrl || (auditResult?.url ?? ''),
          brandName: brandNameInput || (auditResult?.brandName ?? ''),
          githubRepo: repoPayload,
          githubToken: analystToken.trim(),
          approvedPatches: approved,
          aiProvider: selectedAiEngine,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to stage approved fixes to GitHub');
      setAnalystStagingResult(data);
    } catch (err) {
      setAnalystStagingError(err.message);
    } finally {
      setAnalystStagingLoading(false);
    }
  };

  const handleDeployAnalystPr = async () => {
    if (!analystStagingResult?.prNumber || !analystRepo.trim()) return;
    setAnalystDeployLoading(true);
    setAnalystDeployError('');
    try {
      const norm = normalizeGithubRepo(analystRepo.trim());
      const repoPayload = norm ? norm.fullName : analystRepo.trim();
      const res = await fetch('/api/deploy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          githubRepo: repoPayload,
          githubToken: analystToken.trim(),
          prNumber: analystStagingResult.prNumber,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Deployment merge failed');
      setAnalystDeployResult(data);
    } catch (err) {
      setAnalystDeployError(err.message);
    } finally {
      setAnalystDeployLoading(false);
    }
  };

  const handleRunAudit = async (e) => {
    e.preventDefault();
    if (!auditUrl.trim()) return;
    await runAuditForUrl(auditUrl, brandNameInput, activeWorkspace?.id, activeProject?.githubRepo || fixerRepo);
  };

  const handleRunTechFixer = async (e) => {
    e.preventDefault(); if (!fixerUrl.trim()) return;
    setError(''); setDeployError(''); setDeployResult(null); setFixerLoading(true); setFixerResult(null);
    try {
      const norm = normalizeGithubRepo(fixerRepo.trim());
      const repoPayload = norm ? norm.fullName : fixerRepo.trim();
      const res = await fetch('/api/tech-fixer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: fixerUrl.trim(),
          brandName: fixerBrand.trim(),
          githubRepo: repoPayload,
          githubToken: fixerToken.trim(),
          aiProvider: selectedAiEngine,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Auto Tech Fixer failed');
      setFixerResult(data);
    } catch (err) { setError(err.message); }
    finally { setFixerLoading(false); }
  };

  const handleDeployPr = async () => {
    if (!fixerResult?.prNumber || !fixerRepo.trim()) return;
    setDeployLoading(true);
    setDeployError('');
    try {
      const norm = normalizeGithubRepo(fixerRepo.trim());
      const repoPayload = norm ? norm.fullName : fixerRepo.trim();
      const res = await fetch('/api/deploy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          githubRepo: repoPayload,
          githubToken: fixerToken.trim(),
          prNumber: fixerResult.prNumber,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Deployment merge failed');
      setDeployResult(data);
    } catch (err) { setDeployError(err.message); }
    finally { setDeployLoading(false); }
  };

  const handleCrawlTopPages = async () => {
    const urlsToCrawl = auditResult?.discoveredUrls || [];
    if (urlsToCrawl.length === 0) return;
    setError(''); setMultiCrawlLoading(true); setMultiCrawlResults(null);
    try {
      const responses = await Promise.allSettled(urlsToCrawl.map((pageUrl) => fetch('/api/audit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: pageUrl, skipSave: true }) }).then((r) => r.json())));
      const pageRows = responses.map((res, idx) => res.status === 'fulfilled' && res.value?.report ? { url: urlsToCrawl[idx], ...res.value.report, wordCount: res.value.wordCount ?? 0 } : { url: urlsToCrawl[idx], error: 'Could not reach page' });
      setMultiCrawlResults(pageRows);
    } catch (err) { setError(err.message || 'Multi-page crawl failed'); }
    finally { setMultiCrawlLoading(false); }
  };

  const handleGenerateFixes = async (pillar = auditPillarTab, targetOverrideUrl = '') => {
    const rawTarget = (targetOverrideUrl || auditUrl).trim();
    if (!rawTarget) return;
    setError(''); setFixLoading(true);
    const normalizedUrl = /^https?:\/\//i.test(rawTarget) ? rawTarget : `https://${rawTarget}`;
    try {
      const res = await fetch('/api/generate-fixes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: normalizedUrl, brandName: brandNameInput, aiProvider: selectedAiEngine, pillar }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate fixes');
      setGeneratedFixes(data.fixes);
    } catch (err) { setError(err.message); }
    finally { setFixLoading(false); }
  };

  const handleRunXray = async (e) => {
    e.preventDefault(); if (!xrayUrl.trim()) return;
    setError(''); setXrayLoading(true); setXrayResult(null);
    try {
      const res = await fetch('/api/bot-xray', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: xrayUrl.trim() }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI Bot X-Ray failed');
      setXrayResult(data);
    } catch (err) { setError(err.message); }
    finally { setXrayLoading(false); }
  };

  const handleFindSitemap = async (e) => {
    e.preventDefault(); if (!sitemapInputUrl.trim()) return;
    setError(''); setSitemapLoading(true); setSitemapResult(null); setSitemapSearchFilter(''); setSitemapSourceFilter('all'); setSitemapSourceFilter('all');
    try {
      const res = await fetch('/api/sitemap', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: sitemapInputUrl.trim() }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sitemap lookup failed');
      setSitemapResult(data);
    } catch (err) { setError(err.message); }
    finally { setSitemapLoading(false); }
  };

  const handleRunBattle = async (e) => {
    e.preventDefault();
    if (!myBattleUrl.trim() || !rivalBattleUrl.trim()) return;
    setError(''); setBattleLoading(true); setBattleResult(null); setDuelGapFilter('all');
    const normalize = (u) => (/^https?:\/\//i.test(u.trim()) ? u.trim() : `https://${u.trim()}`);
    try {
      const res = await fetch('/api/duel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          myUrl: normalize(myBattleUrl),
          rivalUrl: normalize(rivalBattleUrl),
          aiEngine: selectedAiEngine,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Competitor Duel failed');
      setBattleResult(data);
      fetchHistory();
    } catch (err) { setError(err.message); }
    finally { setBattleLoading(false); }
  };

  const handleRunGeoBatch = async (e) => {
    e.preventDefault();
    const prompts = geoPromptsInput.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 5);
    if (!geoBrand.trim() || !geoDomain.trim() || prompts.length === 0) return;
    setError(''); setGeoLoading(true); setGeoBatchResult(null);
    const runs = []; const competitorCounts = {};
    try {
      for (let i = 0; i < prompts.length; i++) {
        setGeoProgress(`Analyzing prompt ${i + 1} of ${prompts.length}...`);
        const res = await fetch('/api/geo-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            brandName: geoBrand,
            domain: geoDomain,
            prompt: prompts[i],
            aiProvider: selectedAiEngine,
            aiEngine: selectedAiEngine,
            provider: selectedAiEngine,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `Prompt ${i + 1} failed`);
        const evalData = data.analysis || data.geoCheck || data;
        const mentioned = Boolean(evalData.brandMentioned ?? evalData.mentioned);
        (evalData.competitorsMentioned || []).forEach((comp) => { const c = comp.trim(); if (c) competitorCounts[c] = (competitorCounts[c] || 0) + 1; });
        runs.push({
          prompt: prompts[i], mentioned,
          sentiment: evalData.sentiment || 'neutral',
          rankPosition: evalData.rankPosition ?? evalData.position ?? null,
          insight: evalData.visibilityInsight || evalData.reasoning || (mentioned ? `${geoBrand} was cited in the AI response.` : `${geoBrand} was not mentioned.`),
          competitors: evalData.competitorsMentioned || [],
          rawResponse: data.geoCheck?.rawResponse || data.rawResponse || '',
          modelUsed: data.modelUsed || data.geoCheck?.llmProvider || selectedAiEngine,
        });
        if (i < prompts.length - 1) await new Promise((r) => setTimeout(r, 1200));
      }
      const mentionedCount = runs.filter((r) => r.mentioned).length;
      const shareOfVoice = Math.round((mentionedCount / runs.length) * 100);
      const ranked = runs.filter((r) => typeof r.rankPosition === 'number');
      const avgRank = ranked.length > 0 ? (ranked.reduce((s, r) => s + r.rankPosition, 0) / ranked.length).toFixed(1) : null;
      setGeoBatchResult({ brandName: geoBrand, totalPrompts: runs.length, mentionedCount, shareOfVoice, avgRank, topCompetitors: Object.entries(competitorCounts).sort((a, b) => b[1] - a[1]).slice(0, 8), runs });
      fetchHistory();
    } catch (err) { setError(err.message); }
    finally { setGeoLoading(false); setGeoProgress(''); }
  };

  const filteredProjects = selectedProjectId === 'all' ? projects : projects.filter((p) => p.id === selectedProjectId);
  const totalAudits = projects.reduce((s, p) => s + p.audits.length, 0);
  const totalGeoChecks = projects.reduce((s, p) => s + p.geoChecks.length, 0);
  const activeMeta = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === activeTab);

  const switchTab = (tabId) => {
    setError('');
    if (tabId === 'history') fetchHistory();
    if (tabId === 'audit') {
      setActiveTab('audit');
      setAuditPillarTab('overview');
    } else if (['seo', 'technical-seo', 'aeo', 'geo', 'gaps', 'analyst-queue', 'geo-citation'].includes(tabId)) {
      setActiveTab(tabId);
      setAuditPillarTab(tabId);
    } else {
      setActiveTab(tabId);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-[#09090B] dark:text-zinc-100 print:bg-white print:text-zinc-900 selection:bg-indigo-500/30">
      {/* Ambient gradient background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden print:hidden">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-indigo-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl" />
      </div>

      {/* ==================== SIDEBAR ==================== */}
      <aside className="relative w-64 shrink-0 border-r border-slate-200 dark:border-zinc-800/60 bg-white dark:bg-[#0C0C0E] hidden lg:flex flex-col justify-between print:hidden">
        <div>
          <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-200 dark:border-zinc-800/60">
            <div className="relative h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
              <Layers className="h-4 w-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-slate-900 dark:text-zinc-100">Trifecta</p>
              <p className="text-[10px] font-mono text-slate-500 dark:text-zinc-500 tracking-widest">SEO • AEO • GEO</p>
            </div>
          </div>

          <nav className="p-3 space-y-6">
            {NAV_GROUPS.map((group) => (
              <div key={group.label}>
                <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-zinc-600">{group.label}</p>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    const t = TONES[item.accent];
                    return (
                      <button key={item.id} onClick={() => switchTab(item.id)}
                        className={`group w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${isActive ? `${t.soft} ${t.text} border ${t.border}` : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-zinc-400 dark:hover:text-zinc-200 dark:hover:bg-zinc-900/60 border border-transparent'}`}>
                        <Icon className={`w-4 h-4 shrink-0 transition ${isActive ? t.text : 'text-slate-400 group-hover:text-slate-600 dark:text-zinc-500 dark:group-hover:text-zinc-400'}`} />
                        <span className="flex-1 text-left">{item.label}</span>
                        {item.id === 'history' && <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 tabular-nums">{projects.length}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-zinc-800/60 space-y-2">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-400">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span>Neon PostgreSQL Online</span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-zinc-500">
            <Zap className="w-3 h-3 text-indigo-500 dark:text-indigo-400" />
            <span>Engine: {selectedAiEngine === 'auto' ? 'Auto Fallback' : selectedAiEngine.toUpperCase()}</span>
          </div>
        </div>
      </aside>

      {/* ==================== MAIN ==================== */}
      <div className="relative flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 min-h-16 py-2 px-4 sm:px-6 border-b border-slate-200 dark:border-zinc-800/60 bg-white/80 dark:bg-[#09090B]/80 backdrop-blur-xl flex flex-wrap items-center justify-between gap-2.5 sm:gap-4 print:hidden scrollbar-none [&::-webkit-scrollbar]:hidden">
          <div className="flex items-center flex-wrap gap-2 min-w-0 scrollbar-none [&::-webkit-scrollbar]:hidden">
            {/* Multi-Tenant Workspace Switcher */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 hover:border-slate-300 dark:bg-zinc-900/90 dark:border-zinc-800 rounded-xl px-2.5 py-1 shrink-0 transition min-w-0">
              <Building2 className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <label htmlFor="workspace-select" className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400 hidden sm:inline">
                Workspace:
              </label>
              <select
                id="workspace-select"
                value={activeWorkspace?.id || ''}
                onChange={(e) => {
                  if (e.target.value === '__new__') {
                    setIsNewWorkspaceModalOpen(true);
                  } else {
                    const ws = workspaces.find((w) => w.id === e.target.value);
                    if (ws) {
                      setActiveWorkspace(ws);
                      fetchWorkspacesAndProjects(ws.id);
                      fetchHistory(ws.id);
                    }
                  }
                }}
                className="bg-transparent text-slate-800 dark:text-zinc-200 text-xs font-semibold focus:outline-none cursor-pointer max-w-[110px] sm:max-w-[140px] truncate"
              >
                {workspaces.map((ws) => (
                  <option key={ws.id} value={ws.id} className="bg-white text-slate-900 dark:bg-zinc-900 dark:text-zinc-100">
                    {ws.name} ({ws._count?.projects ?? 0})
                  </option>
                ))}
                <option value="__new__" className="bg-indigo-50 text-indigo-700 font-semibold dark:bg-indigo-950 dark:text-indigo-300">
                  + New Workspace...
                </option>
              </select>
            </div>

            {/* Persistent Active Project Switcher */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 hover:border-slate-300 dark:bg-zinc-900/90 dark:border-zinc-800 rounded-xl px-2.5 py-1 shrink-0 transition min-w-0">
              <FolderKanban className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <label htmlFor="project-select" className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400 hidden sm:inline">
                Project:
              </label>
              <select
                id="project-select"
                value={activeProjectId}
                onChange={(e) => {
                  if (e.target.value === '__new__') {
                    setIsNewProjectModalOpen(true);
                  } else if (e.target.value === '') {
                    selectProject(null);
                  } else {
                    const p = workspaceProjects.find((proj) => proj.id === e.target.value);
                    if (p) selectProject(p, true);
                  }
                }}
                className="bg-transparent text-slate-800 dark:text-zinc-200 text-xs font-semibold focus:outline-none cursor-pointer max-w-[110px] sm:max-w-[150px] truncate"
              >
                <option value="" className="bg-white text-slate-600 dark:bg-zinc-900 dark:text-zinc-400">
                  Select Project ▾ ({workspaceProjects.length})
                </option>
                {workspaceProjects.map((p) => (
                  <option key={p.id} value={p.id} className="bg-white text-slate-900 dark:bg-zinc-900 dark:text-zinc-100">
                    {p.name || p.domain} {p.latestAudit?.overallScore ? `(${p.latestAudit.overallScore}/100)` : ''}
                  </option>
                ))}
                <option value="__new__" className="bg-sky-50 text-sky-700 font-semibold dark:bg-sky-950 dark:text-sky-300">
                  + Add Project Once...
                </option>
              </select>
            </div>

            {/* Add Project Once Button */}
            <button
              type="button"
              onClick={() => setIsNewProjectModalOpen(true)}
              className="h-8 px-2.5 rounded-xl flex items-center gap-1 text-xs font-semibold bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/10 dark:border-indigo-500/30 dark:text-indigo-300 dark:hover:bg-indigo-500/20 cursor-pointer shrink-0 transition"
              title="Add a new project once to this workspace"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add Project Once</span>
            </button>

            {/* Re-Audit Active Project Button */}
            {activeProject && (
              <button
                type="button"
                onClick={handleReAuditActiveProject}
                disabled={auditLoading}
                className="h-8 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-emerald-300 dark:hover:bg-emerald-500/20 cursor-pointer shrink-0 transition"
                title={`Re-audit ${activeProject.name || activeProject.domain} without re-entering details`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${auditLoading ? 'animate-spin' : ''}`} />
                <span className="hidden md:inline">{auditLoading ? 'Auditing...' : 'Re-Audit'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center flex-wrap gap-2 shrink-0">
            {/* Smart AI Engine Status Pill & Advanced Override Popover */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setIsEnginePopoverOpen((prev) => !prev)}
                className="h-8 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold bg-slate-50 hover:bg-slate-100 border border-slate-200 hover:border-slate-300 dark:bg-zinc-900/90 dark:hover:bg-zinc-800 dark:border-zinc-800 dark:hover:border-zinc-700 text-slate-700 dark:text-zinc-200 transition cursor-pointer shadow-xs"
                title="Click to view or override active AI Engine"
              >
                <span className="text-amber-500 text-xs">⚡</span>
                <span className="text-slate-500 dark:text-zinc-400 font-medium hidden sm:inline">Smart AI:</span>
                <span className="font-bold text-indigo-600 dark:text-indigo-400">
                  {selectedAiEngine === 'auto'
                    ? 'Auto'
                    : AI_ENGINES.find((e) => e.id === selectedAiEngine)?.shortLabel || selectedAiEngine}
                </span>
                <ChevronDown className={`w-3 h-3 text-slate-400 dark:text-zinc-500 transition-transform ${isEnginePopoverOpen ? 'rotate-180' : ''}`} />
              </button>

              {isEnginePopoverOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setIsEnginePopoverOpen(false)} />
                  <div className="absolute right-0 top-full mt-2 w-72 sm:w-80 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-2xl p-3 z-40 space-y-2.5 animate-in fade-in zoom-in-95">
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800/80 pb-2">
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5 text-amber-500" /> Advanced Engine Override
                        </h4>
                        <p className="text-[10px] text-slate-500 dark:text-zinc-400">
                          Auto-routes queries with automatic multi-provider fallback
                        </p>
                      </div>
                      {selectedAiEngine !== 'auto' && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAiEngine('auto');
                            setIsEnginePopoverOpen(false);
                          }}
                          className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                        >
                          Reset Auto
                        </button>
                      )}
                    </div>

                    <div className="space-y-1">
                      {AI_ENGINES.map((engine) => {
                        const isSelected = selectedAiEngine === engine.id;
                        return (
                          <button
                            key={engine.id}
                            type="button"
                            onClick={() => {
                              setSelectedAiEngine(engine.id);
                              setIsEnginePopoverOpen(false);
                            }}
                            className={`w-full text-left p-2 rounded-xl transition flex items-start justify-between gap-2 cursor-pointer ${
                              isSelected
                                ? 'bg-indigo-50 border border-indigo-200 dark:bg-indigo-950/50 dark:border-indigo-800/60'
                                : 'hover:bg-slate-50 dark:hover:bg-zinc-800/60 border border-transparent'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                                  {engine.label}
                                </span>
                                {engine.badge && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                                    {engine.badge}
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                                {engine.desc}
                              </p>
                            </div>
                            {isSelected && (
                              <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              className="h-8 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-medium border transition-all duration-200 bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300 dark:bg-zinc-900/90 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:hover:border-zinc-700 cursor-pointer shrink-0"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>

            <Button variant="secondary" size="sm" onClick={() => window.print()} className="h-8 px-2.5 shrink-0">
              <Printer className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Export PDF</span>
            </Button>
          </div>
        </header>

        {/* Mobile nav */}
        <div className="lg:hidden px-6 pt-4 print:hidden">
          <div className="flex flex-wrap gap-1.5 p-1.5 rounded-xl bg-white dark:bg-zinc-900/60 border border-slate-200 dark:border-zinc-800/60 shadow-xs dark:shadow-none">
            {NAV_GROUPS.flatMap((g) => g.items).map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button key={item.id} onClick={() => switchTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${isActive ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/30' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 dark:text-zinc-400 dark:hover:text-zinc-200'}`}>
                  <Icon className="w-3.5 h-3.5" />
                  {item.id === 'history' ? `History (${projects.length})` : item.label}
                </button>
              );
            })}
          </div>
        </div>

        <main className="flex-1 px-6 py-8 max-w-7xl w-full mx-auto space-y-6">
          {/* Page header */}
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-slate-200 dark:border-zinc-800/60 pb-6">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-zinc-100 print:text-zinc-900">
                Unified <span className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-indigo-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent">SEO • AEO • GEO</span> Command Center
              </h1>
              <p className="text-slate-500 dark:text-zinc-500 text-sm mt-2 max-w-2xl print:text-zinc-600">
                Audit search readiness, auto-patch technical SEO defects, inspect AI crawler views, duel competitors, and measure LLM Share of Voice.
              </p>
            </div>
          </div>

          {error && (
            <div className="bg-rose-500/5 border border-rose-500/25 text-rose-200 px-5 py-4 rounded-2xl text-sm flex items-start gap-3 print:hidden">
              <XCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-rose-300">Diagnostic Error</p>
                <p className="text-rose-200/70 mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {/* ==================== AUDIT & PILLAR DIAGNOSTICS ==================== */}
          {(['audit', 'seo', 'technical-seo', 'aeo', 'geo', 'gaps', 'analyst-queue', 'geo-citation'].includes(activeTab)) && (
            <div className="space-y-6">
              <Card className="p-5 print:hidden">
                <form onSubmit={handleRunAudit} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                  {activeProject && (
                    <div className="md:col-span-12 flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-zinc-800 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="indigo">
                          Active Project: {activeProject.name || activeProject.domain}
                        </Badge>
                        <span className="text-slate-500 dark:text-zinc-400 font-mono text-[11px]">
                          {activeProject.url || activeProject.domain}
                        </span>
                        {activeProject.githubRepo && (
                          <span className="text-slate-400 dark:text-zinc-500 text-[11px] font-mono">
                            Repo: {activeProject.githubRepo}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-medium">
                        ✓ Registered in {activeWorkspace?.name || 'Workspace'}
                      </span>
                    </div>
                  )}
                  <Input label="Target Website URL" placeholder="https://example.com" value={auditUrl} onChange={(e) => setAuditUrl(e.target.value)} className="md:col-span-5" required />
                  <Input label="Brand Name (optional)" placeholder="Your Brand" value={brandNameInput} onChange={(e) => setBrandNameInput(e.target.value)} className="md:col-span-4" />
                  <div className="md:col-span-3">
                    <Button type="submit" disabled={auditLoading} className="w-full">
                      <Search className="w-4 h-4" /> {auditLoading ? 'Auditing...' : 'Run Full Audit'}
                    </Button>
                  </div>
                </form>
              </Card>

              {/* Live Backend Crawl Telemetry & Step Inspector */}
              {(auditLoading || crawlTrace.length > 0) && (
                <BackendCrawlInspector
                  crawlTrace={crawlTrace}
                  currentStep={liveCrawlStep}
                  isLoading={auditLoading}
                  isOpen={crawlInspectorOpen}
                  onToggleOpen={() => setCrawlInspectorOpen((p) => !p)}
                  selectedStep={selectedTraceStep}
                  onSelectStep={(idx) => setSelectedTraceStep(idx)}
                />
              )}

              {auditResult && (() => {
                const report = auditResult.report || auditResult.scores || auditResult;
                const findings = Array.isArray(report.issues)
                  ? report.issues
                  : Array.isArray(report.issues?.list)
                  ? report.issues.list
                  : Array.isArray(auditResult.diagnostics)
                  ? auditResult.diagnostics
                  : [];
                const breakdown = Array.isArray(auditResult.scoreBreakdown)
                  ? auditResult.scoreBreakdown
                  : Array.isArray(report.scoreBreakdown)
                  ? report.scoreBreakdown
                  : Array.isArray(report.issues?.scoreBreakdown)
                  ? report.issues.scoreBreakdown
                  : [];
                const discoveredCount = auditResult.discoveredUrls?.length || 0;
                
                // 4-pillar scores
                const seoScore = report.seoScore ?? 0;
                const techScore = report.technicalSeoScore ?? report.techScore ?? 0;
                const aeoScore = report.aeoScore ?? 0;
                const geoScore = report.geoScore ?? 0;

                const trifecta = getTrifectaGrade(seoScore, techScore, aeoScore, geoScore);

                // Determine active view mode (overview or specific pillar)
                const isOverview = auditPillarTab === 'overview';
                let heroScore = trifecta.score;
                let heroGrade = trifecta.grade;
                let heroLabel = trifecta.label;
                let heroTone = trifecta.tone;
                let heroCategoryTitle = 'Overall Trifecta Readiness';
                let heroDescription = 'Blended 4-Pillar Score (25% SEO + 25% Tech SEO + 25% AEO + 25% GEO)';

                if (auditPillarTab === 'seo') {
                  const pg = getPillarGrade(seoScore, 'On-Page SEO');
                  heroScore = seoScore;
                  heroGrade = pg.grade;
                  heroLabel = pg.label;
                  heroTone = 'indigo';
                  heroCategoryTitle = 'On-Page SEO Readiness';
                  heroDescription = 'Title, Meta Description, Headings Hierarchy, Alt-Text & Content Depth';
                } else if (auditPillarTab === 'technical-seo') {
                  const pg = getPillarGrade(techScore, 'Technical SEO');
                  heroScore = techScore;
                  heroGrade = pg.grade;
                  heroLabel = pg.label;
                  heroTone = 'violet';
                  heroCategoryTitle = 'Technical SEO Performance';
                  heroDescription = 'HTTPS Security, Canonical URL, robots.txt, sitemap.xml & Viewport Directives';
                } else if (auditPillarTab === 'aeo') {
                  const pg = getPillarGrade(aeoScore, 'AEO Readiness');
                  heroScore = aeoScore;
                  heroGrade = pg.grade;
                  heroLabel = pg.label;
                  heroTone = 'sky';
                  heroCategoryTitle = 'Answer Engine Optimization (AEO)';
                  heroDescription = 'JSON-LD Schemas, Question Headings, 40–60 Word Direct Answers & Lists';
                } else if (auditPillarTab === 'geo') {
                  const pg = getPillarGrade(geoScore, 'GEO Authority');
                  heroScore = geoScore;
                  heroGrade = pg.grade;
                  heroLabel = pg.label;
                  heroTone = 'emerald';
                  heroCategoryTitle = 'Generative Engine Optimization (GEO)';
                  heroDescription = '/llms.txt Manifest, AI Crawlers Allowed, Entity Consistency & LLM Citability';
                }

                const t = TONES[heroTone] || TONES.indigo;

                // Filter breakdown items
                const filteredBreakdown = breakdown.filter((item) => {
                  const itemCat = (item.category || '').toLowerCase();
                  if (isOverview) {
                    if (breakdownCategory === 'all') return true;
                    if (breakdownCategory === 'seo') return itemCat === 'seo';
                    if (breakdownCategory === 'technical-seo') return itemCat === 'technical-seo';
                    if (breakdownCategory === 'aeo') return itemCat === 'aeo';
                    if (breakdownCategory === 'geo') return itemCat === 'geo';
                    return true;
                  }
                  return itemCat === auditPillarTab;
                });

                const earnedVerifiedPoints = filteredBreakdown.reduce((sum, item) => sum + (item.earnedPoints || 0), 0);
                const maxVerifiedPoints = filteredBreakdown.reduce((sum, item) => sum + (item.maxPoints || 0), 0);

                // Filter findings
                const filteredFindings = findings.filter((f) => {
                  if (isOverview) return true;
                  const pillarStr = (typeof f === 'string' ? '' : f.pillar || '').toLowerCase();
                  if (auditPillarTab === 'seo') return pillarStr.includes('seo') && !pillarStr.includes('tech');
                  if (auditPillarTab === 'technical-seo') return pillarStr.includes('tech');
                  if (auditPillarTab === 'aeo') return pillarStr.includes('aeo');
                  if (auditPillarTab === 'geo') return pillarStr.includes('geo');
                  return true;
                });

                const pillarNameDisplay =
                  auditPillarTab === 'seo' ? 'On-Page SEO' :
                  auditPillarTab === 'technical-seo' ? 'Technical SEO' :
                  auditPillarTab === 'aeo' ? 'AEO' :
                  auditPillarTab === 'geo' ? 'GEO' : 'All';

                return (
                  <div className="space-y-6">
                    {/* Interactive Result Sub-Tabs Switcher */}
                    <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white dark:bg-zinc-900/60 border border-slate-200 dark:border-zinc-800/80 rounded-2xl shadow-xs print:hidden">
                      {[
                        { id: 'overview', label: 'Overview', icon: Award, score: trifecta.score },
                        { id: 'seo', label: 'SEO (On-Page)', icon: Globe, score: seoScore },
                        { id: 'technical-seo', label: 'Technical SEO', icon: Code2, score: techScore },
                        { id: 'aeo', label: 'AEO (Answer)', icon: Sparkles, score: aeoScore },
                        { id: 'geo', label: 'GEO (Generative)', icon: Bot, score: geoScore },
                        { id: 'gaps', label: 'Blockers & Gaps', icon: AlertTriangle, count: (auditResult.blockersAndGaps || []).length },
                        { id: 'analyst-queue', label: 'Analyst Queue', icon: GitPullRequest, count: (analystPatches || []).length },
                        { id: 'geo-citation', label: 'GEO Citation Check', icon: ShieldCheck, score: auditResult.geoCitationCheck?.citationScore },
                      ].map((tab) => {
                        const isTabActive = auditPillarTab === tab.id || (['gaps', 'analyst-queue', 'geo-citation'].includes(tab.id) && activeTab === tab.id);
                        const TabIcon = tab.icon;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              setAuditPillarTab(tab.id);
                              setActiveTab(tab.id === 'overview' ? 'audit' : tab.id);
                            }}
                            className={`flex-1 min-w-[120px] flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer ${
                              isTabActive
                                ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-md shadow-indigo-500/20'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800/60'
                            }`}
                          >
                            <TabIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{tab.label}</span>
                            {typeof tab.score === 'number' && (
                              <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                                isTabActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300'
                              }`}>
                                {tab.score}
                              </span>
                            )}
                            {typeof tab.count === 'number' && (
                              <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                                isTabActive ? 'bg-white/20 text-white' : tab.id === 'gaps' ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                              }`}>
                                {tab.count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {(auditPillarTab === 'gaps' || activeTab === 'gaps') ? (
                      <BlockersAndGapsView
                        blockers={auditResult.blockersAndGaps || []}
                        onApplyFix={(b) => handleGenerateFixes(b.pillar || 'seo')}
                      />
                    ) : (auditPillarTab === 'analyst-queue' || activeTab === 'analyst-queue') ? (
                      <AnalystApprovalQueueView
                        patches={analystPatches}
                        onToggleStatus={handleTogglePatchStatus}
                        githubRepo={analystRepo}
                        onChangeRepo={setAnalystRepo}
                        githubToken={analystToken}
                        onChangeToken={setAnalystToken}
                        onSignOffAndCreatePr={handleAnalystSignOff}
                        isStaging={analystStagingLoading}
                        stagingResult={analystStagingResult}
                        stagingError={analystStagingError}
                        onDeployPr={handleDeployAnalystPr}
                        isDeploying={analystDeployLoading}
                        deployResult={analystDeployResult}
                        deployError={analystDeployError}
                      />
                    ) : (auditPillarTab === 'geo-citation') ? (
                      <GeoCitationCheckView
                        geoCitation={
                          auditResult.geoCitationCheck
                            ? {
                                ...auditResult.geoCitationCheck,
                                brandName: auditResult.geoCitationCheck.brandName || brandNameInput || auditResult.inferredBrand || 'Site',
                              }
                            : null
                        }
                        onRunPromptTest={(prompt) => {
                          setGeoBrand(brandNameInput || auditResult.inferredBrand || '');
                          setGeoDomain(auditUrl || auditResult.url || '');
                          setGeoPromptsInput(prompt);
                          switchTab('sov');
                        }}
                      />
                    ) : (
                      <>
                        {/* Grade hero */}
                        <Card className="p-6 relative overflow-hidden">
                      <div className={`absolute inset-0 bg-gradient-to-br ${t.grad} opacity-[0.08]`} />
                      <div className={`absolute top-0 right-0 w-64 h-64 ${t.bg} opacity-10 rounded-full blur-3xl`} />
                      <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
                        <div className="flex items-center gap-5">
                          <div className={`w-20 h-20 rounded-2xl bg-gradient-to-br ${t.grad} flex flex-col items-center justify-center shadow-xl shrink-0`}>
                            <span className="text-2xl font-black text-white leading-none">{heroGrade}</span>
                            <span className="text-[10px] font-mono text-white/90 mt-1">{heroScore}/100</span>
                          </div>
                          <div>
                            <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500 dark:text-zinc-500 uppercase tracking-wider">
                              <Award className="w-3.5 h-3.5" /> {heroCategoryTitle}
                            </div>
                            <h2 className="text-xl font-bold text-slate-900 dark:text-zinc-100 mt-1">{heroLabel}</h2>
                            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">{heroDescription}</p>
                            <p className="text-xs font-mono text-slate-400 dark:text-zinc-500 mt-1 truncate">{report.url || auditUrl}</p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 print:hidden">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleGenerateFixes(auditPillarTab)}
                            disabled={fixLoading}
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            {fixLoading
                              ? 'Generating...'
                              : isOverview
                              ? 'Generate Full Fixes'
                              : `Generate ${auditPillarTab === 'seo' ? 'SEO' : auditPillarTab === 'technical-seo' ? 'Tech' : auditPillarTab.toUpperCase()} Fixes`}
                          </Button>
                          <Button variant="secondary" size="sm" onClick={() => { setFixerUrl(report.url || auditUrl); setFixerBrand(brandNameInput); switchTab('fixer'); }}>
                            <Wrench className="w-3.5 h-3.5" /> Auto-Fix
                          </Button>
                          <Button variant="secondary" size="sm" onClick={() => window.print()}>
                            <Printer className="w-3.5 h-3.5" /> Print PDF
                          </Button>
                        </div>
                      </div>
                    </Card>

                    {/* 4 pillar cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {[
                        { id: 'seo', label: 'On-Page SEO', score: seoScore, tone: 'indigo', weight: '25% weight', icon: Globe },
                        { id: 'technical-seo', label: 'Technical SEO', score: techScore, tone: 'violet', weight: '25% weight', icon: Code2 },
                        { id: 'aeo', label: 'AEO Readiness', score: aeoScore, tone: 'sky', weight: '25% weight', icon: Sparkles },
                        { id: 'geo', label: 'GEO Authority', score: geoScore, tone: 'emerald', weight: '25% weight', icon: Bot },
                      ].map((item) => {
                        const tone = TONES[item.tone];
                        const isSelected = auditPillarTab === item.id;
                        const Icon = item.icon;
                        return (
                          <Card
                            key={item.id}
                            className={`p-5 cursor-pointer transition-all duration-200 ${
                              isSelected
                                ? `ring-2 ring-indigo-500 shadow-md ${tone.soft}`
                                : 'hover:border-slate-300 dark:hover:border-zinc-700'
                            }`}
                            hover
                            onClick={() => {
                              setAuditPillarTab(item.id);
                              setActiveTab(item.id);
                            }}
                          >
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <Icon className={`w-3.5 h-3.5 ${tone.text}`} />
                                  <p className="text-xs font-semibold text-slate-800 dark:text-zinc-300">{item.label}</p>
                                </div>
                                <div className="flex items-baseline gap-1 mt-2">
                                  <span className={`text-3xl font-black tabular-nums ${tone.text}`}>{item.score}</span>
                                  <span className="text-xs font-mono text-slate-400 dark:text-zinc-600">/100</span>
                                </div>
                                <span className="inline-block mt-1 text-[10px] font-mono text-slate-500 bg-slate-100 border border-slate-200 dark:text-zinc-400 dark:bg-zinc-900 dark:border-zinc-800 px-1.5 py-0.5 rounded">
                                  {item.weight}
                                </span>
                              </div>
                              <ScoreRing score={item.score} size={64} thickness={6} tone={item.tone} />
                            </div>
                            <div className="mt-4 h-1.5 bg-slate-100 dark:bg-zinc-800/80 rounded-full overflow-hidden">
                              <div className={`h-full ${tone.bg} rounded-full transition-all duration-1000`} style={{ width: `${item.score}%` }} />
                            </div>
                          </Card>
                        );
                      })}
                    </div>

                    {/* Itemized Mathematical Score Breakdown */}
                    {breakdown.length > 0 && (
                      <Card className="p-6 space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-zinc-800/60 pb-4">
                          <div>
                            <div className="flex items-center gap-2">
                              <Calculator className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                              <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Itemized Mathematical Score Breakdown</h2>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                              Every point is mathematically verified from real HTML, HTTP headers, robots.txt directives, and AI citation signals.
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-zinc-950/60 border border-slate-200 dark:border-zinc-800/80 rounded-xl text-xs print:hidden">
                            {isOverview ? (
                              [
                                { id: 'all', label: 'All' },
                                { id: 'seo', label: 'SEO' },
                                { id: 'technical-seo', label: 'Technical SEO' },
                                { id: 'aeo', label: 'AEO' },
                                { id: 'geo', label: 'GEO' },
                              ].map((cat) => {
                                const isActive = breakdownCategory === cat.id;
                                const count = cat.id === 'all' ? breakdown.length : breakdown.filter((b) => (b.category || '').toLowerCase() === cat.id).length;
                                return (
                                  <button
                                    key={cat.id}
                                    onClick={() => setBreakdownCategory(cat.id)}
                                    className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                                      isActive
                                        ? 'bg-white shadow-xs text-indigo-700 border border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/30'
                                        : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                                    }`}
                                  >
                                    {cat.label} ({count})
                                  </button>
                                );
                              })
                            ) : (
                              <div className="flex items-center gap-2 px-2 py-1">
                                <span className="text-slate-600 dark:text-zinc-400 font-medium">
                                  Filtered: <span className="text-indigo-600 dark:text-indigo-400 font-semibold">{pillarNameDisplay}</span> ({filteredBreakdown.length} checks)
                                </span>
                                <button
                                  onClick={() => {
                                    setAuditPillarTab('overview');
                                    setActiveTab('audit');
                                  }}
                                  className="text-[11px] underline text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 cursor-pointer ml-1"
                                >
                                  View All
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Exact Mathematical Formula Banner */}
                        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-950/70 border border-slate-200 dark:border-zinc-800/80 text-xs font-mono">
                          <div className="space-y-1">
                            {isOverview ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-slate-500 dark:text-zinc-500 font-sans font-medium">
                                  {Array.isArray(auditResult.sampledSubpages) && auditResult.sampledSubpages.length > 0
                                    ? 'Blended Score (70% Home + 30% Subpages):'
                                    : 'Balanced 4-Pillar Formula:'}
                                </span>
                                <span className="text-indigo-600 dark:text-indigo-400 font-bold">SEO {seoScore} × 25%</span>
                                <span className="text-slate-400 dark:text-zinc-600">+</span>
                                <span className="text-violet-600 dark:text-violet-400 font-bold">Tech {techScore} × 25%</span>
                                <span className="text-slate-400 dark:text-zinc-600">+</span>
                                <span className="text-sky-600 dark:text-sky-400 font-bold">AEO {aeoScore} × 25%</span>
                                <span className="text-slate-400 dark:text-zinc-600">+</span>
                                <span className="text-emerald-600 dark:text-emerald-400 font-bold">GEO {geoScore} × 25%</span>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-slate-500 dark:text-zinc-500 font-sans font-medium">
                                  {pillarNameDisplay} Verified Points:
                                </span>
                                <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                                  {earnedVerifiedPoints} earned
                                </span>
                                <span className="text-slate-400 dark:text-zinc-600">/</span>
                                <span className="text-slate-600 dark:text-zinc-300 font-bold">
                                  {maxVerifiedPoints} maximum pts
                                </span>
                                <span className="text-slate-400 dark:text-zinc-500 font-sans">
                                  (Normalized Score: {heroScore}/100)
                                </span>
                              </div>
                            )}

                            {isOverview && Array.isArray(auditResult.sampledSubpages) && auditResult.sampledSubpages.length > 0 && auditResult.homeScores && auditResult.subpageAvgScores && (
                              <div className="text-[11px] text-slate-500 dark:text-zinc-400 font-sans flex flex-wrap items-center gap-2">
                                <span>Homepage: SEO {auditResult.homeScores.seoScore ?? 0} / Tech {auditResult.homeScores.technicalSeoScore ?? 0} / AEO {auditResult.homeScores.aeoScore ?? 0} / GEO {auditResult.homeScores.geoScore ?? 0}</span>
                                <span>•</span>
                                <span>Subpages Avg: SEO {auditResult.subpageAvgScores.seoScore ?? 0} / Tech {auditResult.subpageAvgScores.technicalSeoScore ?? 0} / AEO {auditResult.subpageAvgScores.aeoScore ?? 0} / GEO {auditResult.subpageAvgScores.geoScore ?? 0}</span>
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-slate-700 dark:text-zinc-200">
                            <span className="text-slate-400 dark:text-zinc-500">=</span>
                            <span className="text-sm font-black text-indigo-600 dark:text-indigo-300">{heroScore} / 100</span>
                          </div>
                        </div>

                        {/* Checks Itemized List */}
                        <div className="divide-y divide-slate-200/80 dark:divide-zinc-800/40">
                          {filteredBreakdown.map((item) => {
                            const isPass = item.status === 'pass';
                            const isPartial = item.status === 'partial';
                            const pct = Math.round((item.earnedPoints / item.maxPoints) * 100);
                            const tone = isPass ? 'emerald' : isPartial ? 'amber' : 'rose';
                            const toneStyle = TONES[tone];
                            const itemCat = (item.category || '').toLowerCase();
                            const catTone =
                              itemCat === 'seo' ? 'indigo' :
                              itemCat === 'technical-seo' ? 'violet' :
                              itemCat === 'aeo' ? 'sky' : 'emerald';
                            const catLabel =
                              itemCat === 'seo' ? 'SEO' :
                              itemCat === 'technical-seo' ? 'Technical SEO' :
                              itemCat === 'aeo' ? 'AEO' : 'GEO';

                            return (
                              <div key={item.id} className="py-3.5 flex flex-col md:flex-row md:items-start md:justify-between gap-3 text-xs hover:bg-slate-50 dark:hover:bg-zinc-900/20 px-2 rounded-lg transition">
                                <div className="space-y-1.5 min-w-0 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <Badge tone={catTone}>
                                      {catLabel}
                                    </Badge>
                                    <span className="font-semibold text-slate-900 dark:text-zinc-200">{item.name}</span>
                                  </div>
                                  <p className="text-xs text-slate-600 dark:text-zinc-400 font-mono leading-relaxed break-words">
                                    {item.evidence}
                                  </p>
                                </div>

                                <div className="flex items-center gap-3 shrink-0 self-start md:self-center">
                                  <div className="text-right">
                                    <div className="flex items-center gap-1 font-mono font-bold">
                                      <span className={toneStyle.text}>+{item.earnedPoints}</span>
                                      <span className="text-slate-400 dark:text-zinc-500">/ {item.maxPoints} pts</span>
                                    </div>
                                    <div className="w-20 h-1.5 bg-slate-100 dark:bg-zinc-800/80 rounded-full overflow-hidden mt-1">
                                      <div
                                        className={`h-full ${toneStyle.bg} rounded-full transition-all`}
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                  </div>

                                  <Badge tone={tone} className="w-20 justify-center">
                                    {isPass ? (
                                      <><CheckCircle2 className="w-3 h-3" /> Pass</>
                                    ) : isPartial ? (
                                      <><AlertTriangle className="w-3 h-3" /> Partial</>
                                    ) : (
                                      <><XCircle className="w-3 h-3" /> Fail</>
                                    )}
                                  </Badge>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </Card>
                    )}

                    {/* Sampled Sitemap Subpages Matrix (70/30 Blend) */}
                    {Array.isArray(auditResult.sampledSubpages) && auditResult.sampledSubpages.length > 0 && (
                      <Card className="overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-200 dark:border-zinc-800/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                              <Network className="w-4 h-4 text-indigo-500 dark:text-indigo-400" /> Sampled Sitemap Subpages (70/30 Blend)
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                              Sampled top sitemap URLs contributing 30% to the overall domain score across all 4 pillars.
                            </p>
                          </div>
                          <Badge tone="indigo">{auditResult.sampledSubpages.length} Subpages Sampled</Badge>
                        </div>
                        <div className="divide-y divide-slate-200 dark:divide-zinc-800/40">
                          {auditResult.sampledSubpages.map((sp, idx) => (
                            <div key={idx} className="px-5 py-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-3 text-xs hover:bg-slate-50 dark:hover:bg-zinc-900/30 transition">
                              <div className="min-w-0 max-w-lg space-y-0.5">
                                <p className="font-semibold text-slate-900 dark:text-zinc-200 truncate">{sp.title || sp.url}</p>
                                <p className="font-mono text-slate-500 dark:text-zinc-400 truncate text-[11px]">{sp.url}</p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 tabular-nums">
                                <Badge tone="indigo">SEO {sp.seoScore}</Badge>
                                <Badge tone="violet">Tech {sp.technicalSeoScore ?? 0}</Badge>
                                <Badge tone="sky">AEO {sp.aeoScore}</Badge>
                                <Badge tone="emerald">GEO {sp.geoScore}</Badge>
                                <Badge tone="zinc">{sp.wordCount} words</Badge>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  className="h-7 text-xs px-2.5 ml-2"
                                  onClick={() => { setAuditUrl(sp.url); runAuditForUrl(sp.url, brandNameInput || auditResult.inferredBrand || ''); }}
                                >
                                  Audit Page <ArrowUpRight className="w-3 h-3" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </Card>
                    )}

                    {/* Technical signals bar */}
                    <Card className="p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap gap-2">
                          {(auditResult.inferredBrand || auditResult.brandUsed || brandNameInput) && (
                            <Badge tone="indigo">
                              <Building2 className="w-3 h-3" /> Brand: {auditResult.inferredBrand || auditResult.brandUsed || brandNameInput}
                            </Badge>
                          )}
                          {typeof report.hasLlmsTxt === 'boolean' && (
                            <Badge tone={report.hasLlmsTxt ? 'emerald' : 'rose'}>
                              <CircleDot className="w-3 h-3" /> llms.txt: {report.hasLlmsTxt ? 'Detected' : 'Missing'}
                            </Badge>
                          )}
                          {Array.isArray(report.schemaTypes) && (
                            <Badge tone="zinc"><FileCode2 className="w-3 h-3" /> Schemas: {report.schemaTypes.length ? report.schemaTypes.join(', ') : 'None'}</Badge>
                          )}
                          {typeof auditResult.wordCount === 'number' && (
                            auditResult.isClientRendered ? (
                              <Badge tone="amber"><Globe className="w-3 h-3" /> Rendered DOM ({auditResult.wordCount}w)</Badge>
                            ) : (
                              <Badge tone="sky"><Eye className="w-3 h-3" /> SSR: {auditResult.wordCount} words</Badge>
                            )
                          )}
                          {typeof auditResult.hasSitemap === 'boolean' && (
                            <Badge tone={auditResult.hasSitemap ? 'emerald' : 'rose'}>
                              <Network className="w-3 h-3" /> sitemap.xml: {auditResult.hasSitemap ? `Detected (${auditResult.sitemapUrlCount || 0})` : 'Missing'}
                            </Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 print:hidden">
                          {discoveredCount > 0 && (
                            <Button variant="secondary" size="sm" onClick={handleCrawlTopPages} disabled={multiCrawlLoading}>
                              <Layers className="w-3.5 h-3.5" /> {multiCrawlLoading ? `Crawling...` : `Crawl ${discoveredCount} Pages`}
                            </Button>
                          )}
                          <Button variant="primary" size="sm" onClick={() => handleGenerateFixes(auditPillarTab)} disabled={fixLoading}>
                            <Sparkles className="w-3.5 h-3.5" />
                            {fixLoading
                              ? 'Generating...'
                              : isOverview
                              ? 'Generate Full Fixes'
                              : `Generate ${auditPillarTab === 'seo' ? 'SEO' : auditPillarTab === 'technical-seo' ? 'Tech' : auditPillarTab.toUpperCase()} Fixes`}
                          </Button>
                        </div>
                      </div>
                    </Card>

                    {/* Multi-page matrix */}
                    {multiCrawlResults && (
                      <Card className="overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-200 dark:border-zinc-800/60 flex items-center justify-between">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-2"><Layers className="w-4 h-4 text-sky-500 dark:text-sky-400" /> Multi-Page Audit Matrix</h3>
                          <Badge tone="sky">{multiCrawlResults.length} Pages</Badge>
                        </div>
                        <div className="divide-y divide-slate-200 dark:divide-zinc-800/40">
                          {multiCrawlResults.map((pg, idx) => (
                            <div key={idx} className="px-5 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-2 text-xs hover:bg-slate-50 dark:hover:bg-zinc-900/30 transition">
                              <span className="font-mono text-slate-700 dark:text-zinc-300 truncate max-w-md">{pg.url}</span>
                              {pg.error ? <span className="text-rose-600 dark:text-rose-400">{pg.error}</span> : (
                                <div className="flex flex-wrap items-center gap-2 tabular-nums">
                                  <Badge tone="indigo">SEO {pg.seoScore}</Badge>
                                  <Badge tone="violet">Tech {pg.technicalSeoScore ?? 0}</Badge>
                                  <Badge tone="sky">AEO {pg.aeoScore}</Badge>
                                  <Badge tone="emerald">GEO {pg.geoScore}</Badge>
                                  <Badge tone="zinc">{pg.wordCount}w</Badge>
                                  <Badge tone="zinc">{pg.schemaTypes?.length || 0} schemas</Badge>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </Card>
                    )}

                    {/* Bot access */}
                    {auditResult.botAccess && (
                      <Card className="p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-500 uppercase tracking-wider mr-2">AI Crawlers:</span>
                          {Object.entries(auditResult.botAccess).map(([bot, status]) => (
                            <Badge key={bot} tone={status === 'Allowed' ? 'emerald' : 'rose'}><Bot className="w-3 h-3" /> {bot}: {status}</Badge>
                          ))}
                        </div>
                      </Card>
                    )}

                    {/* Findings */}
                    <Card className="p-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                          <Activity className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                          Diagnostic Findings {isOverview ? '' : `(${pillarNameDisplay})`}
                        </h2>
                        {!isOverview && (
                          <Badge tone="zinc">
                            {filteredFindings.length} issue{filteredFindings.length === 1 ? '' : 's'}
                          </Badge>
                        )}
                      </div>

                      {filteredFindings.length === 0 ? (
                        <div className="flex items-center gap-3 bg-emerald-50 dark:bg-emerald-500/5 border border-emerald-200 dark:border-emerald-500/25 p-4 rounded-xl text-sm text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-5 h-5 shrink-0" />
                          <span>
                            {isOverview
                              ? 'All core SEO, Technical SEO, AEO, and GEO checks passed.'
                              : `All ${pillarNameDisplay} checks passed with no detected gaps.`}
                          </span>
                        </div>
                      ) : (
                        filteredFindings.map((item, idx) => {
                          const isStr = typeof item === 'string';
                          const status = isStr ? 'warn' : item.status;
                          const Icon = status === 'pass' ? CheckCircle2 : status === 'warn' ? AlertTriangle : XCircle;
                          const tone = status === 'pass' ? 'emerald' : status === 'warn' ? 'amber' : 'rose';
                          const t = TONES[tone];
                          return (
                            <div key={idx} className={`flex items-start gap-3 ${t.soft} border ${t.border} p-4 rounded-xl`}>
                              <Icon className={`w-4 h-4 ${t.text} shrink-0 mt-0.5`} />
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-900 dark:text-zinc-200">
                                  {!isStr && item.pillar ? `[${item.pillar}] ` : ''}
                                  {isStr ? item : (item.check || item.title || item.message || item.issue || JSON.stringify(item))}
                                </p>
                                {!isStr && (item.detail || item.description || item.recommendation) && (
                                  <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1 leading-relaxed">{item.detail || item.description || item.recommendation}</p>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </Card>

                    {/* Generated fixes */}
                    {generatedFixes && (
                      <Card className="p-6 space-y-5 border-indigo-200 dark:border-indigo-500/25">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/25">
                              <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                            </div>
                            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">AI-Generated Assets</h2>
                          </div>
                          {generatedFixes.pillar && (
                            <Badge tone="indigo">Focus: {generatedFixes.pillar.toUpperCase()}</Badge>
                          )}
                        </div>
                        {generatedFixes.llmsTxt && <CodeBlock code={generatedFixes.llmsTxt} language="llms.txt" filename="llms.txt" onDownload={handleDownloadFile} onCopy={(c) => handleCopy(c, 'llms')} copied={copiedField === 'llms'} />}
                        {generatedFixes.jsonLdSchema && <CodeBlock code={generatedFixes.jsonLdSchema} language="JSON-LD" filename="schema.json" onDownload={handleDownloadFile} onCopy={(c) => handleCopy(c, 'schema')} copied={copiedField === 'schema'} />}
                        {Array.isArray(generatedFixes.citabilitySnippets) && generatedFixes.citabilitySnippets.length > 0 && (
                          <div className="space-y-3">
                            <h3 className="text-xs font-semibold text-slate-700 dark:text-zinc-300 uppercase tracking-wider">Citability Snippets</h3>
                            <div className="space-y-2.5">
                              {generatedFixes.citabilitySnippets.map((snip, idx) => {
                                const key = `snip-${idx}`;
                                return (
                                  <div key={idx} className="bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800/80 rounded-xl p-4">
                                    <div className="flex items-center justify-between gap-2">
                                      <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">{snip.questionHeading}</p>
                                      <button onClick={() => handleCopy(`${snip.questionHeading}\n${snip.answerFirstParagraph}`, key)} className="text-slate-400 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-white shrink-0 print:hidden">
                                        {copiedField === key ? <Check className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                      </button>
                                    </div>
                                    <p className="text-xs text-slate-700 dark:text-zinc-300 leading-relaxed mt-2">{snip.answerFirstParagraph}</p>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </Card>
                    )}
                      </>
                    )}
                  </div>
                );
              })()}

              {!auditResult && (
                <Card>
                  <EmptyState
                    icon={
                      auditPillarTab === 'seo' ? Globe :
                      auditPillarTab === 'technical-seo' ? Code2 :
                      auditPillarTab === 'aeo' ? Sparkles :
                      auditPillarTab === 'geo' ? Bot :
                      auditPillarTab === 'gaps' ? AlertTriangle :
                      auditPillarTab === 'analyst-queue' ? GitPullRequest :
                      auditPillarTab === 'geo-citation' ? ShieldCheck : Search
                    }
                    title={
                      auditPillarTab === 'seo' ? 'No On-Page SEO audit yet' :
                      auditPillarTab === 'technical-seo' ? 'No Technical SEO audit yet' :
                      auditPillarTab === 'aeo' ? 'No AEO audit yet' :
                      auditPillarTab === 'geo' ? 'No GEO audit yet' :
                      auditPillarTab === 'gaps' ? 'No Blockers or Gaps recorded yet' :
                      auditPillarTab === 'analyst-queue' ? 'No Analyst Patches staged yet' :
                      auditPillarTab === 'geo-citation' ? 'No GEO Citation Check yet' : 'No audit results yet'
                    }
                    description={
                      auditPillarTab === 'seo' ? "Enter a URL above and click 'Run Full Audit' to analyze titles, meta descriptions, headings hierarchy, and content depth." :
                      auditPillarTab === 'technical-seo' ? "Enter a URL above and click 'Run Full Audit' to analyze HTTPS, canonical links, robots.txt, sitemap.xml, and crawler directives." :
                      auditPillarTab === 'aeo' ? "Enter a URL above and click 'Run Full Audit' to analyze JSON-LD schema, question headings, and 40-60 word direct-answer snippets." :
                      auditPillarTab === 'geo' ? "Enter a URL above and click 'Run Full Audit' to analyze /llms.txt manifest, AI crawler access, brand entity consistency, and citability." :
                      auditPillarTab === 'gaps' ? "Enter a URL above and click 'Run Full Audit' to discover high-impact blockers and score recovery opportunities." :
                      auditPillarTab === 'analyst-queue' ? "Enter a URL above and click 'Run Full Audit' to automatically generate candidate patches for analyst review and GitHub PR creation." :
                      auditPillarTab === 'geo-citation' ? "Enter a URL above and click 'Run Full Audit' to assess factual citability, entity clarity, and LLM crawler access." :
                      "Enter a URL above and click 'Run Full Audit' to analyze On-Page SEO, Technical SEO, AEO, and GEO readiness."
                    }
                  />
                </Card>
              )}
            </div>
          )}

          {/* ==================== FIXER ==================== */}
          {activeTab === 'fixer' && (
            <div className="space-y-6">
              <Card className="p-5 print:hidden">
                <form onSubmit={handleRunTechFixer} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                    <Input
                      label="Target Website URL"
                      placeholder="https://example.com"
                      value={fixerUrl}
                      onChange={(e) => setFixerUrl(e.target.value)}
                      className="md:col-span-4"
                      required
                    />
                    <Input
                      label="Brand Name (optional)"
                      placeholder="Your Brand"
                      value={fixerBrand}
                      onChange={(e) => setFixerBrand(e.target.value)}
                      className="md:col-span-3"
                    />
                    <Input
                      label="GitHub Repository (owner/repo)"
                      placeholder="suhitha2004/seo-aeo-geo-app"
                      value={fixerRepo}
                      onChange={(e) => setFixerRepo(e.target.value)}
                      className="md:col-span-3"
                    />
                    <Input
                      label="GitHub Token (optional if in .env)"
                      type="password"
                      placeholder="ghp_... (or leave blank)"
                      value={fixerToken}
                      onChange={(e) => setFixerToken(e.target.value)}
                      className="md:col-span-2"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1 border-t border-slate-200 dark:border-zinc-800/60">
                    <p className="text-xs text-slate-500 dark:text-zinc-500 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
                      <span>Autonomous AI developer crawls the site, generates fixes, and opens a pending PR. Deployment requires explicit human approval.</span>
                    </p>
                    <Button type="submit" disabled={fixerLoading} className="shrink-0">
                      <Wrench className="w-4 h-4" />
                      {fixerLoading ? 'Deep Crawling & Staging PR...' : 'Auto-Fix Site & Stage PR'}
                    </Button>
                  </div>
                </form>
              </Card>

              {fixerResult ? (
                <div className="space-y-6">
                  {/* GitHub Error Notification (if PR creation failed) */}
                  {fixerResult.githubError && (
                    <Card className="p-5 border-rose-200 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10">
                      <div className="flex items-start gap-3">
                        <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">GitHub Pull Request Staging Notice</p>
                          <p className="text-xs text-rose-700 dark:text-rose-300 font-mono leading-relaxed">{fixerResult.githubError}</p>
                          <p className="text-xs text-slate-600 dark:text-zinc-400 mt-2">
                            Fixes were generated and are ready for preview below, but automated branch staging on GitHub requires a valid repository (e.g. <code className="text-slate-800 dark:text-zinc-200 font-mono">owner/repo</code>) and a Personal Access Token with <code className="text-slate-800 dark:text-zinc-200 font-mono">repo</code> permissions.
                          </p>
                        </div>
                      </div>
                    </Card>
                  )}

                  {/* GitHub Pull Request & Deployment Status Card */}
                  {fixerResult.prUrl && (
                    <Card
                      className={`p-6 border-2 relative overflow-hidden transition-all duration-300 ${deployResult?.merged
                          ? 'border-emerald-500/50 bg-gradient-to-b from-emerald-50/50 to-white dark:from-emerald-950/25 dark:to-zinc-900/60'
                          : 'border-indigo-500/40 bg-gradient-to-b from-indigo-50/50 to-white dark:from-indigo-950/30 dark:to-zinc-900/60 shadow-lg shadow-indigo-500/5'
                        }`}
                    >
                      {deployResult?.merged ? (
                        <div className="space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-zinc-800/80 pb-3">
                            <div className="flex items-center gap-2">
                              <Badge tone="emerald">
                                <CheckCircle2 className="w-3.5 h-3.5" /> DEPLOYED LIVE TO PRODUCTION
                              </Badge>
                              <span className="text-xs font-mono text-slate-600 dark:text-zinc-400">PR #{deployResult.prNumber} Successfully Merged</span>
                            </div>
                            <a
                              href={fixerResult.prUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs font-mono text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 font-medium"
                            >
                              View GitHub Pull Request (#{fixerResult.prNumber}) <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>

                          <div className="space-y-2">
                            <h3 className="text-lg font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                              <Rocket className="w-5 h-5 text-emerald-500 dark:text-emerald-400" />
                              Production Deployment Approved & Triggered!
                            </h3>
                            <p className="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed">
                              {deployResult.message || `Pull request #${deployResult.prNumber} has been merged into the default branch. Vercel is now deploying production updates live.`}
                            </p>
                            {deployResult.sha && (
                              <p className="text-xs font-mono text-slate-500 dark:text-zinc-500">
                                Merge Commit SHA: <span className="text-slate-800 dark:text-zinc-300 font-bold">{deployResult.sha.slice(0, 7)}</span> • Repository: <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{deployResult.repo || fixerRepo}</span>
                              </p>
                            )}
                          </div>

                          {/* Vercel production deployment status */}
                          <div className="bg-slate-50 dark:bg-zinc-950/80 border border-slate-200 dark:border-zinc-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs">
                              <Globe className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                              <span className="text-slate-700 dark:text-zinc-300">Live Production Target:</span>
                              <a
                                href={fixerUrl.startsWith('http') ? fixerUrl : `https://${fixerUrl}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-emerald-600 dark:text-emerald-400 hover:underline font-mono truncate max-w-xs"
                              >
                                {fixerUrl}
                              </a>
                            </div>
                            <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 dark:text-emerald-400 dark:bg-emerald-500/10 dark:border-emerald-500/25 px-2 py-0.5 rounded">
                              Vercel Build Active
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-5">
                          {/* Top Status Header */}
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-zinc-800/80 pb-3">
                            <div className="flex items-center gap-2">
                              <Badge tone="amber">
                                <AlertTriangle className="w-3.5 h-3.5" /> PENDING HUMAN APPROVAL
                              </Badge>
                              <span className="text-xs font-mono text-slate-600 dark:text-zinc-400">Pull Request #{fixerResult.prNumber} Staged</span>
                            </div>
                            <a
                              href={fixerResult.prUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/30 dark:hover:bg-indigo-500/30 transition font-mono"
                            >
                              View GitHub Pull Request (#{fixerResult.prNumber}) <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>

                          <div>
                            <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                              <Shield className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                              GitHub Pull Request & Deployment Status
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 leading-relaxed">
                              Autonomous patches have been staged on branch <code className="text-indigo-700 bg-slate-100 border border-slate-200 dark:text-indigo-300 font-mono dark:bg-zinc-950 px-1.5 py-0.5 rounded dark:border-zinc-800">{fixerResult.branchName}</code>. Click below to inspect the diffs or approve live deployment to production.
                            </p>
                          </div>

                          {/* Vercel Preview Deployment Section */}
                          <div className="bg-slate-50 dark:bg-zinc-950/80 border border-slate-200 dark:border-zinc-800/90 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Globe className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-900 dark:text-zinc-200">Vercel Preview Deployment</p>
                                <p className="text-[11px] text-slate-500 dark:text-zinc-500 truncate">
                                   Vercel automatically triggers an isolated preview deployment for this Pull Request.
                                </p>
                              </div>
                            </div>
                            {fixerResult.vercelPreviewUrl && (
                              <a
                                href={fixerResult.vercelPreviewUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-mono bg-white border border-slate-200 text-sky-700 hover:text-sky-800 dark:bg-zinc-900 dark:border-zinc-700 dark:text-sky-300 dark:hover:text-sky-200 shrink-0 transition"
                              >
                                Preview URL <ArrowUpRight className="w-3 h-3" />
                              </a>
                            )}
                          </div>

                          {/* Staged files inventory */}
                          <div className="bg-slate-50 dark:bg-zinc-950/60 border border-slate-200 dark:border-zinc-800/80 rounded-xl p-3.5 space-y-2">
                            <p className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">
                              Staged Files on Branch:
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {(fixerResult.filesChanged || []).map((file, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono bg-white border border-slate-200 text-slate-800 dark:bg-zinc-900/90 dark:border-zinc-700/60 dark:text-zinc-200"
                                >
                                  <CheckCircle2 className="w-3 h-3 text-emerald-500 dark:text-emerald-400 shrink-0" />
                                  {file}
                                </span>
                              ))}
                            </div>
                          </div>

                          {deployError && (
                            <div className="p-3 bg-rose-50 border border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/25 rounded-xl text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                              <XCircle className="w-4 h-4 shrink-0 text-rose-500 dark:text-rose-400" />
                              <span>{deployError}</span>
                            </div>
                          )}

                          {/* Action buttons */}
                          <div className="flex flex-wrap items-center justify-end gap-3 pt-1 border-t border-slate-200 dark:border-zinc-800/60">
                            <Button
                              variant="ghost"
                              onClick={() => {
                                if (window.confirm('Cancel and dismiss this deployment gate?')) {
                                  setFixerResult(null);
                                }
                              }}
                              disabled={deployLoading}
                              className="text-slate-500 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-300"
                            >
                              Reject / Dismiss
                            </Button>
                            <Button
                              variant="primary"
                              onClick={handleDeployPr}
                              disabled={deployLoading}
                              className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-500/20"
                            >
                              <Rocket className="w-4 h-4" />
                              {deployLoading ? 'Merging PR & Deploying Live...' : 'Approve & Merge PR to Deploy Live'}
                            </Button>
                          </div>
                        </div>
                      )}
                    </Card>
                  )}

                  {/* Executive Summary & Crawl Overview */}
                  <Card className="p-6 relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/5 to-indigo-500/5" />
                    <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="flex items-start gap-4">
                        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25">
                          <Zap className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <Badge tone="emerald">
                              <TrendingUp className="w-3 h-3" /> +{fixerResult.estimatedScoreBoost} pts Est. Gain
                            </Badge>
                            <Badge tone="indigo">{fixerResult.patches?.length || 0} Patches Generated</Badge>
                            {fixerResult.snapshot && (
                              <Badge tone="zinc">
                                {fixerResult.snapshot.totalDiscoveredPages || 1} Pages Discovered
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-slate-700 dark:text-zinc-300 mt-1 leading-relaxed">
                            {fixerResult.summary}
                          </p>
                        </div>
                      </div>

                      <Button
                        variant="secondary"
                        onClick={() =>
                          handleDownloadFile(
                            'seo-patches-bundle.html',
                            `<!-- HEAD PATCH -->\n${fixerResult.headPatchBlock}\n\n<!-- NEXT.JS -->\n${fixerResult.nextjsMetadataPatch}\n\n<!-- LLMS.TXT -->\n${fixerResult.llmsTxtContent}\n\n<!-- ROBOTS.TXT -->\n${fixerResult.robotsTxtContent}\n\n<!-- SITEMAP.XML -->\n${fixerResult.sitemapXmlContent}\n\n<!-- SEO SCHEMA -->\n${fixerResult.seoSchemaJsonContent}`,
                            'text/html'
                          )
                        }
                        className="shrink-0"
                      >
                        <Download className="w-4 h-4" /> Download All Patches
                      </Button>
                    </div>
                  </Card>

                  {/* Production Drop-In Code Switcher (6 files) */}
                  <Card className="p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Code2 className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Production Drop-In Patch Files</h3>
                      </div>
                      <div className="flex flex-wrap gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800/60">
                        {[
                          { id: 'html', label: 'HTML <head>' },
                          { id: 'nextjs', label: 'Next.js' },
                          { id: 'llms', label: 'llms.txt' },
                          { id: 'robots', label: 'robots.txt' },
                          { id: 'sitemap', label: 'sitemap.xml' },
                          { id: 'schema', label: 'schema.json' },
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setFixerCodeMode(tab.id)}
                            className={`px-3 py-1.5 rounded-md text-xs font-mono transition ${fixerCodeMode === tab.id
                                ? 'bg-white shadow-xs text-indigo-700 border border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/30'
                                : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200 border border-transparent'
                              }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    {(() => {
                      const map = {
                        html: { code: fixerResult.headPatchBlock, file: 'head-patch.html', lang: 'html' },
                        nextjs: { code: fixerResult.nextjsMetadataPatch, file: 'metadata.js', lang: 'javascript' },
                        llms: { code: fixerResult.llmsTxtContent, file: 'llms.txt', lang: 'text' },
                        robots: { code: fixerResult.robotsTxtContent, file: 'robots.txt', lang: 'text' },
                        sitemap: { code: fixerResult.sitemapXmlContent || '', file: 'sitemap.xml', lang: 'xml' },
                        schema: { code: fixerResult.seoSchemaJsonContent || '', file: 'seo-schema.json', lang: 'json' },
                      };
                      const a = map[fixerCodeMode] || map.html;
                      return (
                        <CodeBlock
                          code={a.code}
                          language={a.lang}
                          filename={a.file}
                          onDownload={handleDownloadFile}
                          onCopy={(c) => handleCopy(c, `fixer-${fixerCodeMode}`)}
                          copied={copiedField === `fixer-${fixerCodeMode}`}
                        />
                      );
                    })()}
                  </Card>

                  {/* Issue-by-Issue Before vs After Patches */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                      Issue-by-Issue Defects & Proposed Fixes ({fixerResult.patches?.length || 0})
                    </h3>
                    {fixerResult.patches?.map((patch, idx) => (
                      <Card key={patch.id || idx} className="p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge
                              tone={
                                patch.severity === 'critical'
                                  ? 'rose'
                                  : patch.severity === 'warning'
                                    ? 'amber'
                                    : 'sky'
                              }
                            >
                              {patch.severity}
                            </Badge>
                            <span className="text-xs font-mono text-slate-500 dark:text-zinc-500">{patch.category}</span>
                            <span className="text-sm font-semibold text-slate-900 dark:text-zinc-100">{patch.issueTitle}</span>
                          </div>
                          <span className="text-[11px] font-mono text-slate-500 dark:text-zinc-500">→ {patch.targetLocation}</span>
                        </div>

                        <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">{patch.explanation}</p>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <span className="text-[11px] font-mono text-rose-600 dark:text-rose-400 flex items-center gap-1 font-semibold">
                              <XCircle className="w-3 h-3" /> − Current (Before)
                            </span>
                            <pre className="bg-rose-50 border border-rose-200 text-rose-900 dark:bg-rose-500/5 dark:border-rose-500/25 rounded-lg p-3 text-xs font-mono dark:text-rose-200/80 overflow-x-auto whitespace-pre-wrap">
                              {patch.currentSnippet}
                            </pre>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-semibold">
                                <CheckCircle2 className="w-3 h-3" /> + Proposed Solution (After)
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopy(patch.fixedSnippet, `patch-${idx}`)}
                                className="text-[11px] text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 flex items-center gap-1 font-medium cursor-pointer"
                              >
                                {copiedField === `patch-${idx}` ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-500 dark:text-emerald-400" /> Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" /> Copy Patch
                                  </>
                                )}
                              </button>
                            </div>
                            <pre className="bg-emerald-50 border border-emerald-200 text-emerald-900 dark:bg-emerald-500/5 dark:border-emerald-500/25 rounded-lg p-3 text-xs font-mono dark:text-emerald-200 overflow-x-auto whitespace-pre-wrap">
                              {patch.fixedSnippet}
                            </pre>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              ) : (
                <Card>
                  <EmptyState
                    icon={Wrench}
                    title="No auto-fix scan yet"
                    description="Enter a website URL above to deep-crawl the site, generate technical SEO/AEO/GEO fixes, and stage a GitHub Pull Request with mandatory human approval."
                  />
                </Card>
              )}
            </div>
          )}

          {/* ==================== XRAY ==================== */}
          {activeTab === 'xray' && (
            <div className="space-y-6">
              <Card className="p-5">
                <form onSubmit={handleRunXray} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                  <Input label="Target URL to Inspect" placeholder="https://example.com" value={xrayUrl} onChange={(e) => setXrayUrl(e.target.value)} className="md:col-span-9" required />
                  <div className="md:col-span-3"><Button type="submit" disabled={xrayLoading} className="w-full"><Bot className="w-4 h-4" /> {xrayLoading ? 'Scanning...' : 'Run X-Ray'}</Button></div>
                </form>
              </Card>

              {xrayResult ? (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <MetricCard label="Visible Words" value={xrayResult.visibleWords} icon={Gauge} tone="indigo" subtitle={`${xrayResult.scriptCount} scripts stripped`} />
                    <MetricCard label="Text/HTML" value={`${xrayResult.textToHtmlRatio}%`} icon={BarChart3} tone="sky" subtitle="Signal density" />
                    <MetricCard label="JS Risk" value={xrayResult.jsRiskLevel} icon={Shield} tone={xrayResult.jsRiskLevel === 'Low' ? 'emerald' : xrayResult.jsRiskLevel === 'Moderate' ? 'amber' : 'rose'} subtitle="SSR hydration" />
                    <MetricCard label="llms.txt" value={xrayResult.hasLlmsTxt ? 'Valid' : 'Missing'} icon={CheckCircle2} tone={xrayResult.hasLlmsTxt ? 'emerald' : 'rose'} subtitle={`llms-full: ${xrayResult.hasLlmsFullTxt ? 'Yes' : 'No'}`} />
                  </div>

                  <Card className="p-5">
                    <div className="flex items-start gap-3">
                      {xrayResult.jsRiskLevel === 'Low' ? <CheckCircle2 className="w-5 h-5 text-emerald-500 dark:text-emerald-400 shrink-0 mt-0.5" /> : <AlertTriangle className="w-5 h-5 text-amber-500 dark:text-amber-400 shrink-0 mt-0.5" />}
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">AI Crawler Rendering Assessment</p>
                        <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1 leading-relaxed">{xrayResult.jsRiskSummary}</p>
                      </div>
                    </div>
                  </Card>

                  <Card className="p-6 space-y-3">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">llmstxt.org Spec Audit</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        { label: 'H1 Title', pass: xrayResult.llmsValidation.hasH1Title },
                        { label: 'Blockquote Summary', pass: xrayResult.llmsValidation.hasBlockquoteSummary },
                        { label: 'Markdown Links', pass: xrayResult.llmsValidation.hasMarkdownLinks },
                      ].map((item) => (
                        <div key={item.label} className={`bg-slate-50 dark:bg-zinc-950 border ${item.pass ? 'border-emerald-200 dark:border-emerald-500/25' : 'border-rose-200 dark:border-rose-500/25'} p-3.5 rounded-xl flex items-center gap-2 text-xs font-mono`}>
                          {item.pass ? <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400" /> : <XCircle className="w-4 h-4 text-rose-500 dark:text-rose-400" />}
                          <span className="text-slate-800 dark:text-zinc-300">{item.label}</span>
                        </div>
                      ))}
                    </div>
                  </Card>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <Card className="lg:col-span-5 p-5 space-y-3">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Heading Tree ({xrayResult.headingOutline.length})</h3>
                      <div className="space-y-1.5 max-h-72 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-zinc-700">
                        {xrayResult.headingOutline.map((h, idx) => (
                          <div key={idx} className="bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800/80 px-3 py-2 rounded-lg text-xs flex items-start gap-2">
                            <Badge tone="indigo">{h.tag}</Badge>
                            <span className="text-slate-800 dark:text-zinc-200">{h.text}</span>
                          </div>
                        ))}
                      </div>
                    </Card>
                    <Card className="lg:col-span-7 p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Raw Crawler Text</h3>
                        <button onClick={() => handleCopy(xrayResult.rawCrawlerText, 'xray-text')} className="text-xs text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 flex items-center gap-1 cursor-pointer">
                          {copiedField === 'xray-text' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copiedField === 'xray-text' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <pre className="bg-slate-900 border border-slate-800 dark:bg-zinc-950 dark:border-zinc-800/80 rounded-xl p-4 text-xs font-mono text-slate-100 dark:text-zinc-300 whitespace-pre-wrap max-h-72 overflow-y-auto leading-relaxed scrollbar-thin scrollbar-thumb-slate-700 dark:scrollbar-thumb-zinc-700">{xrayResult.rawCrawlerText || 'No readable text found.'}</pre>
                    </Card>
                  </div>

                  <Card className="p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">robots.txt AI Policy Generator</h3>
                        <p className="text-xs text-slate-500 dark:text-zinc-500 mt-0.5">Choose AI search-only or allow all AI bots</p>
                      </div>
                      <div className="flex gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800/60">
                        {[{ id: 'search-only', label: 'Search Only' }, { id: 'allow-all', label: 'Allow All' }].map((m) => (
                          <button key={m.id} onClick={() => setRobotsPolicyMode(m.id)}
                            className={`px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${robotsPolicyMode === m.id ? 'bg-white shadow-xs text-indigo-700 border border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/30' : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200 border border-transparent'}`}>{m.label}</button>
                        ))}
                      </div>
                    </div>
                    {(() => {
                      const content = robotsPolicyMode === 'search-only' ? xrayResult.recommendedSearchFirstRobots : xrayResult.recommendedOpenAiRobots;
                      return <CodeBlock code={content} language="robots.txt" filename="robots.txt" onDownload={handleDownloadFile} onCopy={(c) => handleCopy(c, 'robots-policy')} copied={copiedField === 'robots-policy'} />;
                    })()}
                  </Card>
                </div>
              ) : (
                <Card><EmptyState icon={Bot} title="No X-Ray scan yet" description="Enter a URL above to see how AI crawlers view your page without JavaScript." /></Card>
              )}
            </div>
          )}

          {/* ==================== SITEMAP FINDER & FULL SITE CRAWLER ==================== */}
          {activeTab === 'sitemap' && (
            <div className="space-y-6">
              <Card className="p-5">
                <form onSubmit={handleFindSitemap} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                  <Input
                    label="Domain or Website URL for Deep Crawl & Sitemap Discovery"
                    placeholder="https://example.com"
                    value={sitemapInputUrl}
                    onChange={(e) => setSitemapInputUrl(e.target.value)}
                    className="md:col-span-9"
                    required
                  />
                  <div className="md:col-span-3">
                    <Button type="submit" disabled={sitemapLoading} className="w-full">
                      <Network className="w-4 h-4" /> {sitemapLoading ? 'Deep Crawling Site...' : 'Deep Crawl & Find Sitemaps'}
                    </Button>
                  </div>
                </form>
              </Card>

              {sitemapResult ? (() => {
                const totalFound = sitemapResult.totalDiscoveredPages || sitemapResult.urls?.length || 0;
                const sitemapCount = sitemapResult.sitemapUrlCount ?? (sitemapResult.found ? sitemapResult.totalUrls : 0);
                const crawledCount = sitemapResult.crawledPagesCount ?? 0;

                const filteredUrls = (sitemapResult.urls || []).filter((item) => {
                  const query = sitemapSearchFilter.toLowerCase();
                  const matchesSearch = item.loc.toLowerCase().includes(query) ||
                    (item.title && item.title.toLowerCase().includes(query));
                  const matchesSource = sitemapSourceFilter === 'all' || item.source === sitemapSourceFilter;
                  return matchesSearch && matchesSource;
                });

                return (
                  <div className="space-y-6">
                    {/* Top 4 Stat Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {/* Prominent Card: Total Website Pages Found */}
                      <Card className="p-5 border-indigo-200 bg-indigo-50/50 dark:border-indigo-500/40 dark:bg-gradient-to-b dark:from-indigo-950/30 dark:to-zinc-900/50" hover>
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 uppercase tracking-wider">
                            Total Website Pages Found
                          </p>
                          <Badge tone="indigo">True Total</Badge>
                        </div>
                        <p className="text-3xl sm:text-4xl font-black text-indigo-600 dark:text-indigo-400 mt-2.5 tabular-nums">
                          {totalFound}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1.5 flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
                          <span>Deduplicated sitemaps & deep spider</span>
                        </p>
                      </Card>

                      {/* XML Sitemap Detection Card */}
                      <Card className="p-5" hover>
                        <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-500 uppercase tracking-wider">
                          XML Sitemap Status
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                          {sitemapResult.found ? (
                            <>
                              <CheckCircle2 className="w-5 h-5 text-emerald-500 dark:text-emerald-400 shrink-0" />
                              <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400">Detected</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-5 h-5 text-amber-500 dark:text-amber-400 shrink-0" />
                              <span className="text-xl font-bold text-amber-600 dark:text-amber-400">Not Found</span>
                            </>
                          )}
                        </div>
                        <p className="text-xs font-mono text-slate-500 dark:text-zinc-500 mt-2 truncate">
                          {sitemapCount} URLs from XML {sitemapResult.isSitemapIndex ? 'Index' : 'Sitemap'}
                        </p>
                      </Card>

                      {/* Deep Link Spider Card */}
                      <Card className="p-5" hover>
                        <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-500 uppercase tracking-wider">
                          Deep Spider Crawl
                        </p>
                        <div className="flex items-baseline gap-1.5 mt-2">
                          <span className="text-3xl font-black text-sky-600 dark:text-sky-400 tabular-nums">
                            {crawledCount}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-zinc-500">pages reachable</span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-zinc-500 mt-1.5 flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0" />
                          <span>Depth 4 BFS Internal Spider</span>
                        </p>
                      </Card>

                      {/* Sitemap Structure Card */}
                      <Card className="p-5" hover>
                        <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-500 uppercase tracking-wider">
                          Sitemap Architecture
                        </p>
                        <p className="text-xl font-bold text-slate-900 dark:text-zinc-100 mt-2 truncate">
                          {sitemapResult.isSitemapIndex
                            ? `Index (${sitemapResult.childSitemaps?.length || 0} sub-maps)`
                            : sitemapResult.found
                              ? 'Single URLSet'
                              : 'Spider Discovered Only'}
                        </p>
                        <p className="text-xs font-mono text-slate-500 dark:text-zinc-500 mt-2 truncate">
                          {sitemapResult.sitemapUrl || sitemapResult.origin}
                        </p>
                      </Card>
                    </div>

                    {/* Child Sitemaps (if Sitemap Index found) */}
                    {sitemapResult.isSitemapIndex && sitemapResult.childSitemaps?.length > 0 && (
                      <Card className="p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold text-slate-900 dark:text-zinc-200 uppercase tracking-wider flex items-center gap-2">
                            <FolderKanban className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                            Child Sitemaps Parsed Recursively ({sitemapResult.childSitemaps.length})
                          </p>
                          <span className="text-xs font-mono text-slate-500 dark:text-zinc-500">
                            All children resolved & deduplicated
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-zinc-700">
                          {sitemapResult.childSitemaps.map((child, idx) => (
                            <a
                              key={idx}
                              href={child}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-mono bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 dark:bg-zinc-950/80 dark:hover:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-800 transition"
                            >
                              <span className="truncate max-w-xs">{child}</span>
                              <ExternalLink className="w-3 h-3 text-slate-400 dark:text-zinc-500 shrink-0" />
                            </a>
                          ))}
                        </div>
                      </Card>
                    )}

                    {/* Complete Searchable Directory Table of Discovered Pages (ALWAYS shown if urls exist!) */}
                    {sitemapResult.urls?.length > 0 && (
                      <Card className="overflow-hidden">
                        <div className="p-4 border-b border-slate-200 dark:border-zinc-800/60 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                                Discovered Website Pages Directory ({filteredUrls.length} of {totalFound})
                              </h3>
                              <Badge tone="emerald">{totalFound} Pages Total</Badge>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-zinc-500 mt-0.5">
                              Searchable index of all pages discovered via recursive sitemaps and BFS link spider
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5">
                            {/* Source filter tabs */}
                            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 p-0.5 text-xs font-mono">
                              {[
                                { id: 'all', label: `All (${totalFound})` },
                                { id: 'both', label: 'Both' },
                                { id: 'sitemap', label: 'Sitemap' },
                                { id: 'crawl', label: 'Spider' },
                              ].map((tab) => (
                                <button
                                  key={tab.id}
                                  type="button"
                                  onClick={() => setSitemapSourceFilter(tab.id)}
                                  className={`px-2.5 py-1 rounded-md transition cursor-pointer ${sitemapSourceFilter === tab.id
                                    ? 'bg-white shadow-xs text-slate-900 font-medium dark:bg-zinc-800 dark:text-white'
                                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                                    }`}
                                >
                                  {tab.label}
                                </button>
                              ))}
                            </div>

                            {/* Search filter input */}
                            <input
                              type="text"
                              placeholder="Filter by path / title..."
                              value={sitemapSearchFilter}
                              onChange={(e) => setSitemapSearchFilter(e.target.value)}
                              className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 dark:bg-zinc-950 dark:border-zinc-800 dark:text-zinc-200 dark:placeholder:text-zinc-600 w-44"
                            />

                            {/* Export URL list */}
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                let host = 'site';
                                try { host = new URL(sitemapResult.origin).hostname; } catch { }
                                handleDownloadFile(
                                  `${host}-all-discovered-urls.txt`,
                                  filteredUrls.map((u) => u.loc).join('\n')
                                );
                              }}
                            >
                              <Download className="w-3.5 h-3.5" /> Export URLs
                            </Button>

                            {/* Download complete XML sitemap */}
                            {sitemapResult.generatedXml && (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  handleDownloadFile(
                                    'sitemap.xml',
                                    sitemapResult.generatedXml,
                                    'application/xml'
                                  )
                                }
                              >
                                <FileCode2 className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" /> Download XML
                              </Button>
                            )}
                          </div>
                        </div>

                        {/* URLs List */}
                        <div className="max-h-[30rem] overflow-y-auto divide-y divide-slate-200 dark:divide-zinc-800/40 scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-zinc-700">
                          {filteredUrls.length === 0 ? (
                            <div className="p-8 text-center text-xs text-slate-500 dark:text-zinc-500">
                              No pages matching &quot;{sitemapSearchFilter}&quot;
                            </div>
                          ) : (
                            filteredUrls.map((item, idx) => (
                              <div
                                key={idx}
                                className="px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs hover:bg-slate-50 dark:hover:bg-zinc-900/30 transition"
                              >
                                <div className="min-w-0 space-y-1">
                                  <div className="flex items-center gap-2">
                                    {item.source === 'both' ? (
                                      <Badge tone="emerald">Sitemap + Spider</Badge>
                                    ) : item.source === 'sitemap' ? (
                                      <Badge tone="indigo">In Sitemap</Badge>
                                    ) : (
                                      <Badge tone="sky">Spider Crawled</Badge>
                                    )}
                                    <a
                                      href={item.loc}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-slate-800 hover:text-indigo-600 dark:text-zinc-200 dark:hover:text-indigo-400 font-mono flex items-center gap-1.5 truncate"
                                    >
                                      <span className="truncate">{item.loc}</span>
                                      <ExternalLink className="w-3 h-3 shrink-0 text-slate-400 dark:text-zinc-500" />
                                    </a>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-500 dark:text-zinc-500">
                                    {item.title && (
                                      <span className="text-slate-700 dark:text-zinc-400 truncate max-w-xs">
                                        Title: {item.title}
                                      </span>
                                    )}
                                    {typeof item.depth === 'number' && (
                                      <span>Depth: {item.depth}</span>
                                    )}
                                    {item.lastmod && <span>Modified: {item.lastmod}</span>}
                                    {item.changefreq && <span>Freq: {item.changefreq}</span>}
                                    {item.priority && <span>Priority: {item.priority}</span>}
                                  </div>
                                </div>

                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => {
                                    setAuditUrl(item.loc);
                                    setActiveTab('audit');
                                    runAuditForUrl(item.loc);
                                  }}
                                  className="shrink-0 self-start sm:self-auto"
                                >
                                  Audit Page
                                </Button>
                              </div>
                            ))
                          )}
                        </div>
                      </Card>
                    )}

                    {/* Complete Generated XML Sitemap */}
                    {sitemapResult.generatedXml && (
                      <Card className="p-6 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <FileCode2 className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                              <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                                Complete XML Sitemap ({totalFound} Pages)
                              </h3>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-zinc-500 mt-0.5">
                              Production-ready XML sitemap combining all recursive child sitemaps and deep crawler findings
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() =>
                                handleDownloadFile(
                                  'sitemap.xml',
                                  sitemapResult.generatedXml,
                                  'application/xml'
                                )
                              }
                            >
                              <Download className="w-3.5 h-3.5" /> Download sitemap.xml
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleCopy(sitemapResult.generatedXml, 'gen-sitemap')}
                            >
                              {copiedField === 'gen-sitemap' ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" /> Copied XML
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" /> Copy XML
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                        <pre className="bg-slate-900 border border-slate-800 dark:bg-zinc-950 dark:border-zinc-800/80 rounded-xl p-4 text-xs font-mono text-slate-100 dark:text-zinc-300 overflow-x-auto whitespace-pre-wrap max-h-72 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700 dark:scrollbar-thumb-zinc-700">
                          {sitemapResult.generatedXml}
                        </pre>
                      </Card>
                    )}
                  </div>
                );
              })() : (
                <Card>
                  <EmptyState
                    icon={Network}
                    title="No sitemap scan yet"
                    description="Enter a domain above to perform a deep recursive crawl, discover all child sitemaps, and find the true total page count."
                  />
                </Card>
              )}
            </div>
          )}

          {/* ==================== BATTLE ==================== */}
          {activeTab === 'battle' && (
            <div className="space-y-6">
              <Card className="p-5 print:hidden">
                <form onSubmit={handleRunBattle} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                  <Input label="Your Website URL" placeholder="https://yoursite.com" value={myBattleUrl} onChange={(e) => setMyBattleUrl(e.target.value)} className="md:col-span-4" required />
                  <Input label="Competitor URL" placeholder="https://competitor.com" value={rivalBattleUrl} onChange={(e) => setRivalBattleUrl(e.target.value)} className="md:col-span-5" required />
                  <div className="md:col-span-3"><Button type="submit" disabled={battleLoading} className="w-full"><Swords className="w-4 h-4" /> {battleLoading ? 'Comparing...' : 'Run Duel'}</Button></div>
                </form>
              </Card>

              {battleResult ? (() => {
                const myRep = battleResult.myData?.report || battleResult.myData?.scores || battleResult.myData || {};
                const rivalRep = battleResult.rivalData?.report || battleResult.rivalData?.scores || battleResult.rivalData || {};
                const myDomain = battleResult.myDomain || battleResult.myData?.project?.domain || 'Your Site';
                const rivalDomain = battleResult.rivalDomain || battleResult.rivalData?.project?.domain || 'Competitor';
                const myTech = myRep.technicalSeoScore ?? myRep.techScore ?? 0;
                const rivalTech = rivalRep.technicalSeoScore ?? rivalRep.techScore ?? 0;
                const mySeo = myRep.seoScore ?? 0;
                const rivalSeo = rivalRep.seoScore ?? 0;
                const myAeo = myRep.aeoScore ?? 0;
                const rivalAeo = rivalRep.aeoScore ?? 0;
                const myGeo = myRep.geoScore ?? 0;
                const rivalGeo = rivalRep.geoScore ?? 0;

                const myTotal = mySeo + myTech + myAeo + myGeo;
                const rivalTotal = rivalSeo + rivalTech + rivalAeo + rivalGeo;
                const combinedSum = myTotal + rivalTotal;
                const spread = Math.abs(myTotal - rivalTotal);
                const mySharePct = combinedSum > 0 ? Math.round((myTotal / combinedSum) * 100) : 50;
                const rivalSharePct = 100 - mySharePct;
                const iWin = myTotal > rivalTotal;
                const theyWin = rivalTotal > myTotal;

                // 4 Pillars for comparison
                const pillarRows = [
                  { id: 'seo', label: 'On-Page SEO', mine: mySeo, theirs: rivalSeo, icon: Globe, tone: 'indigo' },
                  { id: 'tech', label: 'Technical SEO', mine: myTech, theirs: rivalTech, icon: Code2, tone: 'violet' },
                  { id: 'aeo', label: 'AEO Readiness', mine: myAeo, theirs: rivalAeo, icon: Sparkles, tone: 'sky' },
                  { id: 'geo', label: 'GEO Authority', mine: myGeo, theirs: rivalGeo, icon: Bot, tone: 'emerald' },
                ];

                // Detailed comparison matrix rows
                const myBotCount = Object.values(battleResult.myData?.botAccess || {}).filter((v) => v === 'Allowed').length;
                const rivalBotCount = Object.values(battleResult.rivalData?.botAccess || {}).filter((v) => v === 'Allowed').length;

                const matrixRows = [
                  { label: 'On-Page SEO Score', category: 'SEO', myVal: mySeo, rivalVal: rivalSeo, myDisplay: `${mySeo}/100`, rivalDisplay: `${rivalSeo}/100`, delta: mySeo - rivalSeo, suffix: ' pts' },
                  { label: 'Technical SEO Score', category: 'Tech', myVal: myTech, rivalVal: rivalTech, myDisplay: `${myTech}/100`, rivalDisplay: `${rivalTech}/100`, delta: myTech - rivalTech, suffix: ' pts' },
                  { label: 'AEO Readiness Score', category: 'AEO', myVal: myAeo, rivalVal: rivalAeo, myDisplay: `${myAeo}/100`, rivalDisplay: `${rivalAeo}/100`, delta: myAeo - rivalAeo, suffix: ' pts' },
                  { label: 'GEO Authority Score', category: 'GEO', myVal: myGeo, rivalVal: rivalGeo, myDisplay: `${myGeo}/100`, rivalDisplay: `${rivalGeo}/100`, delta: myGeo - rivalGeo, suffix: ' pts' },
                  { label: '/llms.txt Manifest', category: 'GEO', myVal: myRep.hasLlmsTxt ? 1 : 0, rivalVal: rivalRep.hasLlmsTxt ? 1 : 0, isBool: true },
                  { label: 'XML Sitemap Directives', category: 'Tech', myVal: battleResult.myData?.hasSitemap ? 1 : 0, rivalVal: battleResult.rivalData?.hasSitemap ? 1 : 0, isBool: true, myCount: battleResult.myData?.sitemapUrlCount, rivalCount: battleResult.rivalData?.sitemapUrlCount },
                  { label: 'Structured JSON-LD Schemas', category: 'AEO', myVal: (myRep.schemaTypes || []).length, rivalVal: (rivalRep.schemaTypes || []).length, myDisplay: `${(myRep.schemaTypes || []).length} Schemas`, rivalDisplay: `${(rivalRep.schemaTypes || []).length} Schemas`, delta: (myRep.schemaTypes || []).length - (rivalRep.schemaTypes || []).length, suffix: ' Schemas' },
                  { label: 'SSR / DOM Content Words', category: 'SEO', myVal: battleResult.myData?.wordCount ?? 0, rivalVal: battleResult.rivalData?.wordCount ?? 0, myDisplay: `${battleResult.myData?.wordCount ?? 0}w`, rivalDisplay: `${battleResult.rivalData?.wordCount ?? 0}w`, delta: (battleResult.myData?.wordCount ?? 0) - (battleResult.rivalData?.wordCount ?? 0), suffix: ' words' },
                  { label: 'AI Bots Allowed in robots.txt', category: 'GEO', myVal: myBotCount, rivalVal: rivalBotCount, myDisplay: `${myBotCount}/5 Allowed`, rivalDisplay: `${rivalBotCount}/5 Allowed`, delta: myBotCount - rivalBotCount, suffix: ' Bots' },
                ];

                // Competitive Gaps
                let allGaps = Array.isArray(battleResult.competitiveGaps) && battleResult.competitiveGaps.length > 0
                  ? battleResult.competitiveGaps
                  : [];

                if (allGaps.length === 0) {
                  // Fallback computation
                  if (!myRep.hasLlmsTxt && rivalRep.hasLlmsTxt) {
                    allGaps.push({
                      id: 'geo_llms_txt',
                      name: 'Domain Root /llms.txt Manifest',
                      category: 'geo',
                      tier: 'CRITICAL DEFICIT',
                      tierWeight: 3,
                      deficit: 25,
                      potentialGain: 25,
                      yourValue: 'Missing /llms.txt',
                      rivalValue: `Published by ${rivalDomain}`,
                      whyItMatters: `${rivalDomain} publishes an official /llms.txt, enabling LLM search engines to cite authoritative data directly.`,
                      actionPlan: `Deploy an authoritative /llms.txt file to https://${myDomain}/llms.txt describing core services and key pages.`,
                    });
                  } else if (!myRep.hasLlmsTxt && !rivalRep.hasLlmsTxt) {
                    allGaps.push({
                      id: 'geo_llms_txt',
                      name: 'Domain Root /llms.txt Manifest',
                      category: 'geo',
                      tier: 'QUICK WIN / FIRST-MOVER OPPORTUNITY',
                      tierWeight: 1,
                      deficit: 0,
                      potentialGain: 25,
                      yourValue: 'Missing /llms.txt',
                      rivalValue: 'Missing on competitor too',
                      whyItMatters: `Neither site publishes /llms.txt. Be the first mover to unlock instant +25 GEO points and direct AI citations.`,
                      actionPlan: `Generate and deploy /llms.txt via Auto Tech Fixer to outrank ${rivalDomain} in AI search engines.`,
                    });
                  }

                  if ((myRep.schemaTypes || []).length < (rivalRep.schemaTypes || []).length) {
                    allGaps.push({
                      id: 'aeo_schemas',
                      name: 'Structured JSON-LD Schema Gap',
                      category: 'aeo',
                      tier: (rivalRep.schemaTypes || []).length - (myRep.schemaTypes || []).length >= 2 ? 'CRITICAL DEFICIT' : 'MODERATE GAP',
                      tierWeight: 2,
                      deficit: 20,
                      potentialGain: 20,
                      yourValue: `${(myRep.schemaTypes || []).length} Schemas (${(myRep.schemaTypes || []).join(', ') || 'None'})`,
                      rivalValue: `${(rivalRep.schemaTypes || []).length} Schemas (${(rivalRep.schemaTypes || []).join(', ')})`,
                      whyItMatters: `${rivalDomain} has richer structured data enabling Google rich snippets and LLM entity graph citations.`,
                      actionPlan: `Add Organization, FAQPage, and Service JSON-LD schemas into your document <head>.`,
                    });
                  }

                  if (!battleResult.myData?.hasSitemap && battleResult.rivalData?.hasSitemap) {
                    allGaps.push({
                      id: 'tech_sitemap',
                      name: 'XML Sitemap Directives',
                      category: 'technical-seo',
                      tier: 'MODERATE GAP',
                      tierWeight: 2,
                      deficit: 15,
                      potentialGain: 15,
                      yourValue: 'Missing /sitemap.xml',
                      rivalValue: `Present on ${rivalDomain}`,
                      whyItMatters: `${rivalDomain} feeds all subpages directly to search engines via XML sitemap, ensuring complete indexation.`,
                      actionPlan: `Generate a dynamic /sitemap.xml file listing all canonical URLs.`,
                    });
                  }

                  if (myTech < rivalTech) {
                    allGaps.push({
                      id: 'tech_seo_lead',
                      name: 'Technical SEO Infrastructure',
                      category: 'technical-seo',
                      tier: rivalTech - myTech >= 25 ? 'CRITICAL DEFICIT' : 'MODERATE GAP',
                      tierWeight: 2,
                      deficit: rivalTech - myTech,
                      potentialGain: rivalTech - myTech,
                      yourValue: `${myTech}/100 pts`,
                      rivalValue: `${rivalTech}/100 pts (+${rivalTech - myTech} lead)`,
                      whyItMatters: `${rivalDomain} maintains stronger technical search hygiene across canonical tags, robots directives, and crawlability.`,
                      actionPlan: `Run Auto Tech Fixer to patch canonical tags, robots.txt directives, and mobile viewports.`,
                    });
                  }

                  if (myGeo < rivalGeo) {
                    allGaps.push({
                      id: 'geo_authority_lead',
                      name: 'Generative Engine Authority',
                      category: 'geo',
                      tier: rivalGeo - myGeo >= 25 ? 'CRITICAL DEFICIT' : 'MODERATE GAP',
                      tierWeight: 2,
                      deficit: rivalGeo - myGeo,
                      potentialGain: rivalGeo - myGeo,
                      yourValue: `${myGeo}/100 pts`,
                      rivalValue: `${rivalGeo}/100 pts (+${rivalGeo - myGeo} lead)`,
                      whyItMatters: `${rivalDomain} has superior AI crawler access and content structure for LLM recommendations.`,
                      actionPlan: `Unblock AI search bots and publish verified factual content blocks.`,
                    });
                  }
                }

                const criticalCount = allGaps.filter((g) => g.tier === 'CRITICAL DEFICIT').length;
                const moderateCount = allGaps.filter((g) => g.tier === 'MODERATE GAP').length;
                const opportunityCount = allGaps.filter((g) => g.tier === 'QUICK WIN / FIRST-MOVER OPPORTUNITY').length;

                const filteredGaps = allGaps.filter((g) => {
                  if (duelGapFilter === 'critical') return g.tier === 'CRITICAL DEFICIT';
                  if (duelGapFilter === 'moderate') return g.tier === 'MODERATE GAP';
                  if (duelGapFilter === 'opportunity') return g.tier === 'QUICK WIN / FIRST-MOVER OPPORTUNITY';
                  return true;
                });

                return (
                  <div className="space-y-6">
                    {/* Overall Winner & Points Share Tug-of-War */}
                    <Card className="p-6 relative overflow-hidden">
                      <div
                        className={`absolute inset-0 bg-gradient-to-r ${
                          iWin
                            ? 'from-emerald-500/10 via-emerald-500/5 to-transparent'
                            : theyWin
                            ? 'from-rose-500/10 via-rose-500/5 to-transparent'
                            : 'from-amber-500/10 to-transparent'
                        }`}
                      />
                      <div className="relative space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                          <div className="flex items-center gap-4">
                            <div
                              className={`p-3.5 rounded-2xl ${
                                iWin
                                  ? 'bg-emerald-500/15 border-emerald-500/30'
                                  : theyWin
                                  ? 'bg-rose-500/15 border-rose-500/30'
                                  : 'bg-amber-500/15 border-amber-500/30'
                              } border shadow-xs`}
                            >
                              <Trophy
                                className={`w-7 h-7 ${
                                  iWin
                                    ? 'text-emerald-500 dark:text-emerald-400'
                                    : theyWin
                                    ? 'text-rose-500 dark:text-rose-400'
                                    : 'text-amber-500 dark:text-amber-400'
                                }`}
                              />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] text-slate-500 dark:text-zinc-500 uppercase tracking-wider font-semibold">
                                  Head-to-Head Duel Outcome
                                </span>
                                <span
                                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                                    iWin
                                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                                      : theyWin
                                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300'
                                      : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                                  }`}
                                >
                                  {iWin ? 'Victory' : theyWin ? 'Competitor Advantage' : 'Tie Game'}
                                </span>
                              </div>
                              <h2 className="text-2xl font-black text-slate-900 dark:text-zinc-100 mt-1">
                                {iWin
                                  ? `${myDomain} Outperforms ${rivalDomain}`
                                  : theyWin
                                  ? `${rivalDomain} Leads the Race`
                                  : 'Both Domains Deadlocked'}
                              </h2>
                              <p className="text-sm font-mono text-slate-600 dark:text-zinc-400 mt-0.5">
                                {myTotal} pts vs {rivalTotal} pts ({spread === 0 ? 'Exact Tie' : `${spread} pt point spread`})
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 print:hidden">
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => {
                                setAuditUrl(battleResult.myUrl || myBattleUrl);
                                setBrandNameInput(myDomain);
                                handleGenerateFixes('all', battleResult.myUrl || myBattleUrl);
                                switchTab('audit');
                              }}
                            >
                              <Sparkles className="w-3.5 h-3.5" /> Generate Closing Fixes
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setFixerUrl(battleResult.myUrl || myBattleUrl);
                                setFixerBrand(myDomain);
                                switchTab('fixer');
                              }}
                            >
                              <Wrench className="w-3.5 h-3.5" /> Auto-Fix Site
                            </Button>
                          </div>
                        </div>

                        {/* Points Share Tug-of-War Progress Bar */}
                        <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-zinc-950/70 border border-slate-200 dark:border-zinc-800/80 space-y-2.5">
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 shadow-xs" />
                              <span className="font-semibold text-slate-900 dark:text-zinc-200 truncate max-w-[160px]">{myDomain}</span>
                              <span className="font-mono text-indigo-600 dark:text-indigo-400 font-bold">
                                {myTotal} pts ({mySharePct}%)
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold">
                              <span className="text-slate-400 dark:text-zinc-500">•</span>
                              <span className={iWin ? 'text-emerald-600 dark:text-emerald-400' : theyWin ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-zinc-400'}>
                                {spread === 0 ? 'Dead Heat' : `${spread} pt gap (${iWin ? `${myDomain} ahead` : `${rivalDomain} ahead`})`}
                              </span>
                              <span className="text-slate-400 dark:text-zinc-500">•</span>
                            </div>

                            <div className="flex items-center gap-2 sm:justify-end">
                              <span className="font-mono text-amber-600 dark:text-amber-400 font-bold">
                                ({rivalSharePct}%) {rivalTotal} pts
                              </span>
                              <span className="font-semibold text-slate-900 dark:text-zinc-200 truncate max-w-[160px]">{rivalDomain}</span>
                              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-xs" />
                            </div>
                          </div>

                          <div className="h-5 w-full bg-slate-200/80 dark:bg-zinc-800/80 rounded-full overflow-hidden p-0.5 flex relative shadow-inner">
                            <div
                              className="h-full bg-gradient-to-r from-indigo-600 to-indigo-500 rounded-l-full transition-all duration-1000 flex items-center justify-start pl-2.5 text-white font-mono text-[10px] font-bold shadow-xs"
                              style={{ width: `${Math.max(10, Math.min(90, mySharePct))}%` }}
                            >
                              {mySharePct}%
                            </div>
                            <div className="w-1 h-full bg-white dark:bg-zinc-950 z-10 shrink-0" />
                            <div
                              className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-r-full transition-all duration-1000 flex items-center justify-end pr-2.5 text-slate-950 font-mono text-[10px] font-bold shadow-xs"
                              style={{ width: `${Math.max(10, Math.min(90, rivalSharePct))}%` }}
                            >
                              {rivalSharePct}%
                            </div>
                          </div>
                        </div>
                      </div>
                    </Card>

                    {/* Visual Pillar Comparison (Radar + Horizontal Bars) */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      {/* 4-Axis Radar Chart */}
                      <Card className="lg:col-span-5 p-6 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                              <Target className="w-4 h-4 text-indigo-500 dark:text-indigo-400" /> 4-Axis Discipline Radar
                            </h3>
                            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 dark:text-zinc-500">Polygon Overlay</span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                            Visual symmetry comparison across all four core search algorithms.
                          </p>
                        </div>

                        <div className="my-2">
                          <CompetitorRadarChart
                            myScores={{ seo: mySeo, tech: myTech, aeo: myAeo, geo: myGeo }}
                            rivalScores={{ seo: rivalSeo, tech: rivalTech, aeo: rivalAeo, geo: rivalGeo }}
                            myDomain={myDomain}
                            rivalDomain={rivalDomain}
                          />
                        </div>

                        <p className="text-[11px] text-center text-slate-500 dark:text-zinc-500 italic">
                          Larger outer polygon indicates superior multi-engine search authority.
                        </p>
                      </Card>

                      {/* Side-by-Side Horizontal Progress Bars */}
                      <Card className="lg:col-span-7 p-6 space-y-4 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                              <BarChart3 className="w-4 h-4 text-sky-500 dark:text-sky-400" /> Pillar Head-to-Head & Deltas
                            </h3>
                            <span className="text-[10px] font-mono text-slate-400 dark:text-zinc-500">Normalized 0–100</span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                            Direct score comparison with color-coded point leads and deficits.
                          </p>
                        </div>

                        <div className="space-y-3.5">
                          {pillarRows.map((p) => {
                            const delta = p.mine - p.theirs;
                            const isAhead = delta > 0;
                            const isBehind = delta < 0;
                            const Icon = p.icon;

                            return (
                              <div key={p.id} className="p-3.5 bg-slate-50/80 dark:bg-zinc-950/60 border border-slate-200 dark:border-zinc-800/80 rounded-xl space-y-2">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <div className="p-1 rounded-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800">
                                      <Icon className="w-3.5 h-3.5 text-slate-600 dark:text-zinc-300" />
                                    </div>
                                    <span className="text-xs font-bold text-slate-900 dark:text-zinc-200">{p.label}</span>
                                  </div>

                                  <div>
                                    {isAhead ? (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 dark:text-emerald-400 dark:bg-emerald-500/10 dark:border-emerald-500/25 px-2 py-0.5 rounded-full">
                                        <TrendingUp className="w-3 h-3" /> +{delta} pts ahead
                                      </span>
                                    ) : isBehind ? (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-rose-700 bg-rose-50 border border-rose-200 dark:text-rose-400 dark:bg-rose-500/10 dark:border-rose-500/25 px-2 py-0.5 rounded-full">
                                        <AlertTriangle className="w-3 h-3" /> -{Math.abs(delta)} pts behind
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-slate-600 bg-slate-100 border border-slate-200 dark:text-zinc-400 dark:bg-zinc-800 dark:border-zinc-700 px-2 py-0.5 rounded-full">
                                        <CheckCircle2 className="w-3 h-3" /> Tied
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Parallel Progress Bars */}
                                <div className="space-y-1.5 font-mono text-xs">
                                  <div className="flex items-center gap-2.5">
                                    <span className="w-24 text-[11px] text-slate-600 dark:text-zinc-400 truncate font-sans">{myDomain}</span>
                                    <div className="flex-1 h-2 bg-slate-200/90 dark:bg-zinc-800 rounded-full overflow-hidden">
                                      <div
                                        className="h-full bg-gradient-to-r from-indigo-600 to-indigo-500 rounded-full transition-all duration-700"
                                        style={{ width: `${p.mine}%` }}
                                      />
                                    </div>
                                    <span className="w-8 text-right font-bold text-indigo-600 dark:text-indigo-400">{p.mine}</span>
                                  </div>

                                  <div className="flex items-center gap-2.5">
                                    <span className="w-24 text-[11px] text-slate-600 dark:text-zinc-400 truncate font-sans">{rivalDomain}</span>
                                    <div className="flex-1 h-2 bg-slate-200/90 dark:bg-zinc-800 rounded-full overflow-hidden">
                                      <div
                                        className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-full transition-all duration-700"
                                        style={{ width: `${p.theirs}%` }}
                                      />
                                    </div>
                                    <span className="w-8 text-right font-bold text-amber-600 dark:text-amber-400">{p.theirs}</span>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </Card>
                    </div>

                    {/* Head-to-Head Comparison Matrix */}
                    <Card className="overflow-hidden">
                      <div className="px-5 py-4 border-b border-slate-200 dark:border-zinc-800/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                            <Layers className="w-4 h-4 text-indigo-500 dark:text-indigo-400" /> Comparison Matrix & Signal Inspection
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                            Audit signals, content word density, crawler permissions, and schema tags.
                          </p>
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                          <Badge tone="indigo">{myDomain}</Badge>
                          <span className="text-slate-400">vs</span>
                          <Badge tone="amber">{rivalDomain}</Badge>
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-100/80 dark:bg-zinc-950/60 border-b border-slate-200 dark:border-zinc-800/60 text-[11px] uppercase tracking-wider text-slate-500 dark:text-zinc-500 font-semibold">
                              <th className="py-3 px-5">Dimension / Signal</th>
                              <th className="py-3 px-5 text-indigo-600 dark:text-indigo-400">{myDomain}</th>
                              <th className="py-3 px-5 text-amber-600 dark:text-amber-400">{rivalDomain}</th>
                              <th className="py-3 px-5">Advantage & Delta</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-zinc-800/40">
                            {matrixRows.map((row, idx) => {
                              const myW = row.myVal > row.rivalVal;
                              const rW = row.rivalVal > row.myVal;

                              return (
                                <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-zinc-900/30 transition">
                                  <td className="py-3.5 px-5 font-medium text-slate-900 dark:text-zinc-200">
                                    <div className="flex items-center gap-2">
                                      <Badge tone={row.category === 'SEO' ? 'indigo' : row.category === 'Tech' ? 'violet' : row.category === 'AEO' ? 'sky' : 'emerald'}>
                                        {row.category}
                                      </Badge>
                                      <span>{row.label}</span>
                                    </div>
                                  </td>

                                  <td className="py-3.5 px-5 font-mono">
                                    {row.isBool ? (
                                      row.myVal ? (
                                        <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-200 dark:text-emerald-400 dark:bg-emerald-500/10 dark:border-emerald-500/25 px-2 py-0.5 rounded-md font-semibold text-[11px]">
                                          <CheckCircle2 className="w-3 h-3" /> Detected {row.myCount ? `(${row.myCount})` : ''}
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 text-rose-700 bg-rose-50 border border-rose-200 dark:text-rose-400 dark:bg-rose-500/10 dark:border-rose-500/25 px-2 py-0.5 rounded-md font-semibold text-[11px]">
                                          <XCircle className="w-3 h-3" /> Missing
                                        </span>
                                      )
                                    ) : (
                                      <div className="flex items-center gap-2">
                                        <span className={`font-bold ${myW ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-700 dark:text-zinc-300'}`}>
                                          {row.myDisplay}
                                        </span>
                                        {myW && <Trophy className="w-3 h-3 text-amber-500" />}
                                      </div>
                                    )}
                                  </td>

                                  <td className="py-3.5 px-5 font-mono">
                                    {row.isBool ? (
                                      row.rivalVal ? (
                                        <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-200 dark:text-emerald-400 dark:bg-emerald-500/10 dark:border-emerald-500/25 px-2 py-0.5 rounded-md font-semibold text-[11px]">
                                          <CheckCircle2 className="w-3 h-3" /> Detected {row.rivalCount ? `(${row.rivalCount})` : ''}
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 text-rose-700 bg-rose-50 border border-rose-200 dark:text-rose-400 dark:bg-rose-500/10 dark:border-rose-500/25 px-2 py-0.5 rounded-md font-semibold text-[11px]">
                                          <XCircle className="w-3 h-3" /> Missing
                                        </span>
                                      )
                                    ) : (
                                      <div className="flex items-center gap-2">
                                        <span className={`font-bold ${rW ? 'text-amber-600 dark:text-amber-400' : 'text-slate-700 dark:text-zinc-300'}`}>
                                          {row.rivalDisplay}
                                        </span>
                                        {rW && <Trophy className="w-3 h-3 text-amber-500" />}
                                      </div>
                                    )}
                                  </td>

                                  <td className="py-3.5 px-5 font-mono text-xs">
                                    {myW ? (
                                      <span className="inline-flex items-center gap-1 text-emerald-700 font-bold dark:text-emerald-400">
                                        <TrendingUp className="w-3.5 h-3.5" /> +{row.delta}{row.suffix || ' pts'} (Lead)
                                      </span>
                                    ) : rW ? (
                                      <span className="inline-flex items-center gap-1 text-rose-600 font-bold dark:text-rose-400">
                                        <AlertTriangle className="w-3.5 h-3.5" /> -{Math.abs(row.delta)}{row.suffix || ' pts'} (Behind)
                                      </span>
                                    ) : (
                                      <span className="text-slate-500 dark:text-zinc-400 font-semibold">Tied</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </Card>

                    {/* Prioritized Actionable Suggestions & Gap Finder */}
                    <Card className="p-6 space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-zinc-800/60 pb-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <Target className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                              Prioritized Competitive Gap Finder & Action Plan
                            </h2>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                            Ranked deficits and quick-win opportunities sorted by potential score gain.
                          </p>
                        </div>

                        {/* Filter Buttons */}
                        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-zinc-950/60 border border-slate-200 dark:border-zinc-800/80 rounded-xl text-xs print:hidden">
                          {[
                            { id: 'all', label: `All Gaps (${allGaps.length})` },
                            { id: 'critical', label: `Critical (${criticalCount})` },
                            { id: 'moderate', label: `Moderate (${moderateCount})` },
                            { id: 'opportunity', label: `Quick Wins (${opportunityCount})` },
                          ].map((btn) => (
                            <button
                              key={btn.id}
                              onClick={() => setDuelGapFilter(btn.id)}
                              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                                duelGapFilter === btn.id
                                  ? 'bg-white shadow-xs text-indigo-700 border border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/30'
                                  : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                              }`}
                            >
                              {btn.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {filteredGaps.length === 0 ? (
                        <div className="flex items-center gap-3 bg-emerald-50 dark:bg-emerald-500/5 border border-emerald-200 dark:border-emerald-500/25 p-5 rounded-xl text-sm text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-5 h-5 shrink-0" />
                          <div>
                            <p className="font-semibold">No active deficits detected for this filter</p>
                            <p className="text-xs text-emerald-600/80 dark:text-emerald-400/80 mt-0.5">
                              {myDomain} matches or outperforms {rivalDomain} across all analyzed metrics in this category.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {filteredGaps.map((gap, i) => {
                            const isCritical = gap.tier === 'CRITICAL DEFICIT';
                            const isModerate = gap.tier === 'MODERATE GAP';
                            const tierTone = isCritical ? 'rose' : isModerate ? 'amber' : 'sky';
                            const t = TONES[tierTone];

                            return (
                              <div
                                key={i}
                                className={`p-5 rounded-2xl border ${t.border} ${t.soft} space-y-4 transition-all duration-200`}
                              >
                                {/* Gap Header */}
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200/60 dark:border-zinc-800/60 pb-3">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span
                                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono tracking-wider uppercase border ${
                                        isCritical
                                          ? 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/30'
                                          : isModerate
                                          ? 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30'
                                          : 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-500/30'
                                      }`}
                                    >
                                      {gap.tier}
                                    </span>
                                    <Badge tone={gap.category === 'seo' ? 'indigo' : gap.category === 'technical-seo' ? 'violet' : gap.category === 'aeo' ? 'sky' : 'emerald'}>
                                      {gap.category?.toUpperCase()}
                                    </Badge>
                                    <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">{gap.name}</h3>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/25 px-2.5 py-0.5 rounded-full">
                                      +{gap.potentialGain} pts Potential Gain
                                    </span>
                                  </div>
                                </div>

                                {/* Metric Comparison Box */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
                                  <div className="p-3 rounded-xl bg-white dark:bg-zinc-900/80 border border-slate-200 dark:border-zinc-800/80 space-y-1">
                                    <span className="text-[10px] font-sans font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                                      Your Site ({myDomain})
                                    </span>
                                    <p className="font-bold text-slate-900 dark:text-zinc-100 text-xs break-words">{gap.yourValue}</p>
                                  </div>

                                  <div className="p-3 rounded-xl bg-white dark:bg-zinc-900/80 border border-slate-200 dark:border-zinc-800/80 space-y-1">
                                    <span className="text-[10px] font-sans font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                                      Competitor ({rivalDomain})
                                    </span>
                                    <p className="font-bold text-slate-900 dark:text-zinc-100 text-xs break-words">{gap.rivalValue}</p>
                                  </div>
                                </div>

                                {/* Why Competitor Outranks & Action Plan */}
                                <div className="space-y-2 text-xs">
                                  <div className="flex items-start gap-2">
                                    <span className="font-semibold text-slate-700 dark:text-zinc-300 shrink-0">Why Competitor Leads:</span>
                                    <span className="text-slate-600 dark:text-zinc-400">{gap.whyItMatters}</span>
                                  </div>

                                  <div className="flex items-start gap-2">
                                    <span className="font-semibold text-indigo-700 dark:text-indigo-300 shrink-0">Recommended Action:</span>
                                    <span className="text-slate-800 dark:text-zinc-200 font-medium">{gap.actionPlan}</span>
                                  </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="pt-2 flex flex-wrap items-center gap-2.5 print:hidden">
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    onClick={() => {
                                      setFixerUrl(battleResult.myUrl || myBattleUrl);
                                      setFixerBrand(myDomain);
                                      switchTab('fixer');
                                    }}
                                  >
                                    <Wrench className="w-3.5 h-3.5" /> Apply Fix in Auto Tech Fixer
                                  </Button>
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => {
                                      setAuditUrl(battleResult.myUrl || myBattleUrl);
                                      setBrandNameInput(myDomain);
                                      handleGenerateFixes(gap.category || 'all', battleResult.myUrl || myBattleUrl);
                                      switchTab(
                                        gap.category === 'seo' ? 'seo' :
                                        gap.category === 'technical-seo' ? 'technical-seo' :
                                        gap.category === 'aeo' ? 'aeo' :
                                        gap.category === 'geo' ? 'geo' : 'audit'
                                      );
                                    }}
                                  >
                                    <Sparkles className="w-3.5 h-3.5" /> Generate Fix Code
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </Card>
                  </div>
                );
              })() : (
                <Card><EmptyState icon={Swords} title="No duel yet" description="Enter your URL and a competitor URL to run a head-to-head comparison." /></Card>
              )}
            </div>
          )}

          {/* ==================== GEO SHARE OF VOICE ==================== */}
          {(activeTab === 'sov' || activeTab === 'geo-sov') && (
            <div className="space-y-6">
              <Card className="p-5 print:hidden">
                <form onSubmit={handleRunGeoBatch} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input label="Target Brand Name" placeholder="Your Brand" value={geoBrand} onChange={(e) => setGeoBrand(e.target.value)} required />
                    <Input label="Brand Domain" placeholder="yoursite.com" value={geoDomain} onChange={(e) => setGeoDomain(e.target.value)} required />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-medium text-slate-700 dark:text-zinc-400">Buyer-Intent AI Prompts (1-5)</label>
                      <button type="button" onClick={() => setGeoPromptsInput(`Best AI automation companies in India\nTop MVP development agencies for startups\nLeading enterprise AI consulting firms`)} className="text-xs text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 cursor-pointer">+ Fill Samples</button>
                    </div>
                    <textarea rows={4} placeholder="One prompt per line..." value={geoPromptsInput} onChange={(e) => setGeoPromptsInput(e.target.value)} className="w-full bg-slate-50 hover:bg-slate-50 focus:bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 leading-relaxed transition-all dark:bg-zinc-950/60 dark:border-zinc-800/80 dark:text-zinc-100 dark:placeholder:text-zinc-600" required />
                  </div>
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <span className="text-xs text-slate-500 dark:text-zinc-500 flex items-center gap-1.5">{geoProgress && <span className="animate-pulse h-2 w-2 rounded-full bg-indigo-500" />}{geoProgress || 'Runs up to 5 prompts and calculates AI Share of Voice.'}</span>
                    <Button type="submit" disabled={geoLoading} className="shrink-0"><BarChart3 className="w-4 h-4" /> {geoLoading ? 'Running...' : 'Measure Share of Voice'}</Button>
                  </div>
                </form>
              </Card>

              {geoBatchResult ? (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <MetricCard label="Share of Voice" value={`${geoBatchResult.shareOfVoice}%`} icon={BarChart3} tone="emerald" subtitle={`${geoBatchResult.mentionedCount}/${geoBatchResult.totalPrompts} prompts`} />
                    <MetricCard label="Avg Rank" value={geoBatchResult.avgRank ? `#${geoBatchResult.avgRank}` : '—'} icon={TrendingUp} tone="indigo" subtitle="Across ranked recs" />
                    <MetricCard label="Competitors" value={geoBatchResult.topCompetitors.length} icon={Target} tone="amber" subtitle="Unique rivals cited" />
                  </div>

                  {geoBatchResult.topCompetitors.length > 0 && (
                    <Card className="p-5 space-y-3">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Citation Leaderboard</h3>
                      <div className="flex flex-wrap gap-2">
                        {geoBatchResult.topCompetitors.map(([name, count], idx) => (
                          <Badge key={idx} tone="amber"><span className="font-semibold">{name}</span><span className="ml-1 text-amber-700 dark:text-amber-300">{count}x</span></Badge>
                        ))}
                      </div>
                    </Card>
                  )}

                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Prompt Breakdown</h3>
                    {geoBatchResult.runs.map((run, idx) => {
                      const key = `batch-${idx}`;
                      const isOpen = !!expandedItems[key];
                      return (
                        <Card key={idx} className="p-5 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                            <p className="text-sm font-medium text-slate-900 dark:text-zinc-100">{idx + 1}. &quot;{run.prompt}&quot;</p>
                            <div className="flex items-center gap-2 shrink-0">
                              <Badge tone={run.mentioned ? 'emerald' : 'rose'}>{run.mentioned ? (run.rankPosition ? `#${run.rankPosition}` : 'Mentioned') : 'Not Mentioned'}</Badge>
                              <Badge tone="zinc">{run.sentiment}</Badge>
                            </div>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">{run.insight}</p>
                          <button onClick={() => toggleExpand(key)} className="text-xs text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 flex items-center gap-1 print:hidden cursor-pointer">
                            {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />} {isOpen ? 'Hide' : 'View'} Raw Answer ({run.modelUsed})
                          </button>
                          {isOpen && <div className="bg-slate-900 border border-slate-800 text-slate-100 dark:bg-zinc-950 dark:border-zinc-800/80 rounded-xl p-4 text-xs font-mono dark:text-zinc-300 max-h-56 overflow-y-auto whitespace-pre-wrap leading-relaxed scrollbar-thin scrollbar-thumb-slate-700 dark:scrollbar-thumb-zinc-700">{run.rawResponse}</div>}
                        </Card>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <Card><EmptyState icon={MessageSquare} title="No GEO analysis yet" description="Enter your brand and buyer-intent prompts to measure your AI Share of Voice." /></Card>
              )}
            </div>
          )}

          {/* ==================== HISTORY ==================== */}
          {activeTab === 'history' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <MetricCard label="Projects" value={projects.length} icon={FolderKanban} tone="indigo" />
                <MetricCard label="Site Audits" value={totalAudits} icon={Search} tone="sky" />
                <MetricCard label="GEO Checks" value={totalGeoChecks} icon={MessageSquare} tone="emerald" />
                <Card className="p-4 flex items-center print:hidden">
                  <div className="flex items-center gap-2 w-full">
                    <select value={selectedProjectId} onChange={(e) => setSelectedProjectId(e.target.value)} className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-500 dark:bg-zinc-950 dark:border-zinc-800 dark:text-zinc-200 cursor-pointer">
                      <option value="all">All ({projects.length})</option>
                      {projects.map((p) => <option key={p.id} value={p.id}>{p.brandName}</option>)}
                    </select>
                    <Button variant="secondary" size="icon" onClick={fetchHistory} disabled={historyLoading} title="Refresh"><RefreshCw className={`w-4 h-4 ${historyLoading ? 'animate-spin' : ''}`} /></Button>
                  </div>
                </Card>
              </div>

              {filteredProjects.length === 0 ? (
                <Card><EmptyState icon={FolderKanban} title="No saved records" description="Run a Site Audit or GEO Citation Check to save records into PostgreSQL." /></Card>
              ) : filteredProjects.map((project) => (
                <Card key={project.id} className="p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-zinc-800/60 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/25"><Globe className="w-4 h-4 text-indigo-600 dark:text-indigo-400" /></div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">{project.brandName}</h2>
                          {activeProjectId === project.id && (
                            <Badge tone="indigo">Active Project</Badge>
                          )}
                        </div>
                        <p className="text-xs font-mono text-slate-500 dark:text-zinc-500">{project.domain || project.url}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 print:hidden">
                      <Button
                        variant={activeProjectId === project.id ? "secondary" : "outline"}
                        size="sm"
                        onClick={() => {
                          const wp = workspaceProjects.find((p) => p.id === project.id);
                          if (wp) {
                            selectProject(wp, true);
                          } else {
                            const latestAudit = project.audits && project.audits[0] ? project.audits[0] : null;
                            selectProject({
                              ...project,
                              url: project.url || (project.domain?.startsWith('http') ? project.domain : `https://${project.domain}`),
                              latestAudit,
                            }, true);
                          }
                        }}
                        className={activeProjectId === project.id ? "border-indigo-500 text-indigo-600 dark:text-indigo-400 font-semibold bg-indigo-50/50 dark:bg-indigo-950/30" : ""}
                      >
                        <FolderKanban className="w-3.5 h-3.5" />
                        {activeProjectId === project.id ? 'Active Project' : 'Select Project'}
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          const target = project.domain ? (project.domain.startsWith('http') ? project.domain : `https://${project.domain}`) : project.url;
                          setAuditUrl(target);
                          setBrandNameInput(project.brandName);
                          switchTab('audit');
                          runAuditForUrl(target, project.brandName);
                        }}
                      >
                        <Play className="w-3.5 h-3.5" /> Run Unified Pipeline
                      </Button>
                      <Badge tone="zinc">{project.audits.length} Audits • {project.geoChecks.length} GEO</Badge>
                      <Button variant="secondary" size="sm" onClick={() => handleExportProjectMarkdown(project)}><Download className="w-3.5 h-3.5" /> Export</Button>
                      <Button variant="danger" size="icon" onClick={() => handleDeleteRecord(project.id, 'project', `project "${project.brandName}"`)} disabled={deletingId === project.id}><Trash2 className="w-3.5 h-3.5" /></Button>
                    </div>
                  </div>

                  <ScoreTrendChart audits={project.audits} />

                  {project.audits.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500 dark:text-zinc-500">Saved Audits</h3>
                      <div className="space-y-2">
                        {project.audits.map((audit) => {
                          const isOpen = !!expandedItems[audit.id];
                          const diagnostics = Array.isArray(audit.issues) ? audit.issues : [];
                          return (
                            <div key={audit.id} className="bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800/80 rounded-xl overflow-hidden">
                              <div className="flex items-center justify-between pr-3">
                                <button onClick={() => toggleExpand(audit.id)} className="flex-1 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-left hover:bg-slate-100/60 dark:hover:bg-zinc-900/30 transition cursor-pointer">
                                  <div className="space-y-1 min-w-0">
                                    <p className="text-xs font-mono text-slate-600 dark:text-zinc-400 truncate">{audit.url} • {new Date(audit.createdAt).toLocaleString()}</p>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <Badge tone="indigo">SEO {audit.seoScore}</Badge>
                                      <Badge tone="violet">Tech {audit.technicalSeoScore ?? 0}</Badge>
                                      <Badge tone="sky">AEO {audit.aeoScore}</Badge>
                                      <Badge tone="emerald">GEO {audit.geoScore}</Badge>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-500 shrink-0">
                                    <span>{isOpen ? 'Hide' : 'Details'}</span>
                                    {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                  </div>
                                </button>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setAuditUrl(audit.url);
                                      setBrandNameInput(project.brandName);
                                      switchTab('audit');
                                      runAuditForUrl(audit.url, project.brandName);
                                    }}
                                    className="text-xs"
                                  >
                                    <Play className="w-3 h-3 text-indigo-500" /> Re-audit
                                  </Button>
                                  <Button variant="ghost" size="icon" onClick={() => handleDeleteRecord(audit.id, 'audit', 'site audit')} disabled={deletingId === audit.id} className="text-slate-400 hover:text-rose-600 dark:text-zinc-500 dark:hover:text-rose-400"><Trash2 className="w-4 h-4" /></Button>
                                </div>
                              </div>
                              {isOpen && (
                                <div className="px-4 pb-4 pt-3 border-t border-slate-200 dark:border-zinc-800/60 space-y-3">
                                  <div className="flex flex-wrap gap-2">
                                    <Badge tone={audit.hasLlmsTxt ? 'emerald' : 'rose'}>llms.txt: {audit.hasLlmsTxt ? 'Yes' : 'No'}</Badge>
                                    <Badge tone="zinc">Schemas: {audit.schemaTypes?.length ? audit.schemaTypes.join(', ') : 'None'}</Badge>
                                  </div>
                                  {diagnostics.length > 0 && (
                                    <div className="space-y-2">
                                      {diagnostics.map((item, idx) => {
                                        const isStr = typeof item === 'string';
                                        const status = isStr ? 'warn' : item.status;
                                        const Icon = status === 'pass' ? CheckCircle2 : status === 'warn' ? AlertTriangle : XCircle;
                                        const tone = status === 'pass' ? 'emerald' : status === 'warn' ? 'amber' : 'rose';
                                        const t = TONES[tone];
                                        return (
                                          <div key={idx} className={`flex items-start gap-2.5 ${t.soft} border ${t.border} p-3 rounded-lg text-xs`}>
                                            <Icon className={`w-4 h-4 ${t.text} shrink-0 mt-0.5`} />
                                            <div className="min-w-0">
                                              <p className="font-medium text-slate-900 dark:text-zinc-200">{!isStr && item.pillar ? `[${item.pillar}] ` : ''}{isStr ? item : (item.check || item.title || item.message || item.issue || item.name)}</p>
                                              {!isStr && (item.detail || item.description || item.recommendation) && <p className="text-slate-600 dark:text-zinc-400 mt-0.5">{item.detail || item.description || item.recommendation}</p>}
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {project.geoChecks.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500 dark:text-zinc-500">GEO Citation History</h3>
                      <div className="space-y-2">
                        {project.geoChecks.map((check) => {
                          const isOpen = !!expandedItems[check.id];
                          return (
                            <div key={check.id} className="bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800/80 rounded-xl overflow-hidden">
                              <div className="flex items-center justify-between pr-3">
                                <button onClick={() => toggleExpand(check.id)} className="flex-1 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-left hover:bg-slate-100/60 dark:hover:bg-zinc-900/30 transition cursor-pointer">
                                  <div className="space-y-1 min-w-0">
                                    <p className="text-xs text-slate-900 dark:text-zinc-200 truncate">&quot;{check.prompt}&quot;</p>
                                    <p className="text-[11px] font-mono text-slate-500 dark:text-zinc-500">{new Date(check.createdAt).toLocaleString()}</p>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <Badge tone={check.brandMentioned ? 'emerald' : 'rose'}>{check.brandMentioned ? 'Cited' : 'Not Cited'}</Badge>
                                    <Badge tone="zinc">{check.sentiment || 'neutral'}</Badge>
                                  </div>
                                </button>
                                <Button variant="ghost" size="icon" onClick={() => handleDeleteRecord(check.id, 'geo', 'GEO check')} disabled={deletingId === check.id} className="text-slate-400 hover:text-rose-600 dark:text-zinc-500 dark:hover:text-rose-400"><Trash2 className="w-4 h-4" /></Button>
                              </div>
                              {isOpen && check.rawResponse && (
                                <div className="px-4 pb-4 pt-3 border-t border-slate-200 dark:border-zinc-800/60">
                                  <pre className="bg-slate-900 border border-slate-800 text-slate-100 dark:bg-zinc-900/50 dark:border-zinc-800 rounded-lg p-3 text-xs font-mono dark:text-zinc-300 max-h-48 overflow-y-auto whitespace-pre-wrap leading-relaxed scrollbar-thin scrollbar-thumb-slate-700 dark:scrollbar-thumb-zinc-700">{check.rawResponse}</pre>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </main>

        {/* ==================== MODAL: CREATE WORKSPACE ==================== */}
        {isNewWorkspaceModalOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/25">
                    <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">Create Multi-Tenant Workspace</h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">Separate client domains and brand portfolios.</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsNewWorkspaceModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer p-1"
                >
                  <XCircle className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateWorkspace} className="space-y-4">
                <Input
                  label="Workspace Name"
                  placeholder="e.g. Acme Corp, Client Alpha, Marketing Sites"
                  value={newWorkspaceName}
                  onChange={(e) => setNewWorkspaceName(e.target.value)}
                  required
                  autoFocus
                />
                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setIsNewWorkspaceModalOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" size="sm" disabled={!newWorkspaceName.trim()}>
                    <Plus className="w-3.5 h-3.5" /> Create Workspace
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ==================== MODAL: ADD PROJECT ONCE ==================== */}
        {isNewProjectModalOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/25">
                    <FolderKanban className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">Add Project to {activeWorkspace?.name || 'Workspace'}</h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">Register once to access all audits, crawl logs, and fixes anytime.</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsNewProjectModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer p-1"
                >
                  <XCircle className="w-4 h-4" />
                </button>
              </div>

              {projectModalError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-500/10 dark:border-rose-500/25 dark:text-rose-300 text-xs flex items-center gap-2">
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>{projectModalError}</span>
                </div>
              )}

              <form onSubmit={handleSaveProjectOnce} className="space-y-3.5">
                <Input
                  label="Website URL"
                  placeholder="https://example.com"
                  value={newProjectUrl}
                  onChange={(e) => setNewProjectUrl(e.target.value)}
                  required
                  autoFocus
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Brand Name (optional)"
                    placeholder="e.g. Acme AI"
                    value={newProjectBrand}
                    onChange={(e) => setNewProjectBrand(e.target.value)}
                  />
                  <Input
                    label="Project Label (optional)"
                    placeholder="e.g. Primary Marketing Site"
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                  />
                </div>
                <Input
                  label="GitHub Repo (optional)"
                  placeholder="e.g. owner/repo"
                  value={newProjectRepo}
                  onChange={(e) => setNewProjectRepo(e.target.value)}
                />

                <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={newProjectRunAudit}
                    onChange={(e) => setNewProjectRunAudit(e.target.checked)}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 dark:bg-zinc-800 dark:border-zinc-700"
                  />
                  <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                    Run initial 4-pillar audit immediately upon saving
                  </span>
                </label>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setIsNewProjectModalOpen(false)}
                    disabled={isSavingProject}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" size="sm" disabled={isSavingProject || !newProjectUrl.trim()}>
                    <Plus className="w-3.5 h-3.5" />
                    {isSavingProject ? 'Saving Project...' : 'Register Project'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}
        {/* ==================== TRIFECTA AI GUIDE ASSISTANT ==================== */}
        <AppAssistant
          activeWorkspace={activeWorkspace}
          activeProject={activeProject}
          activeTab={activeTab}
          auditPillarTab={auditPillarTab}
          auditResult={auditResult}
          aiEngine={selectedAiEngine}
          switchTab={switchTab}
        />
      </div>
    </div>
  );
}