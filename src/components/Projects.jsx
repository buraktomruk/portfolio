import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Activity, ArrowUpRight, ChevronDown, Circle, FolderGit2, Github, ShieldCheck, Sparkles, Star } from 'lucide-react';
import {
  activeProductCount,
  engineeringMomentumThemeKeys,
  featuredWorkItems,
  secondaryWorkItems,
} from '../data/featuredWork.js';
import { useGithubResource } from '../hooks/useGithubResource.js';
import {
  buildGithubSignalMetrics,
  getGithubProfileUrl,
  GITHUB_PROJECTS_ENDPOINT,
  GITHUB_STATS_ENDPOINT,
  GITHUB_ACTIVITY_ENDPOINT,
  isGithubActivityEnvelope,
  isGithubProjectsEnvelope,
  isGithubStatsEnvelope,
  GITHUB_PROJECTS_MAX_DISPLAY,
  PRODUCT_SHOWCASE_URL,
} from '../shared/githubStats.js';

const LANGUAGE_COLORS = {
  JavaScript: 'text-yellow-300',
  TypeScript: 'text-blue-300',
  Python: 'text-sky-300',
  Java: 'text-orange-300',
  'C++': 'text-pink-300',
  Ruby: 'text-red-300',
  Go: 'text-cyan-300',
  Rust: 'text-orange-200',
  HTML: 'text-orange-300',
  CSS: 'text-blue-300',
  Vue: 'text-emerald-300',
  Swift: 'text-orange-300',
  Dart: 'text-cyan-300',
  PHP: 'text-indigo-300',
};

const ACCENT_STYLES = {
  amber: {
    card: 'from-amber-500/8 via-transparent to-transparent dark:from-amber-500/10 dark:via-transparent dark:to-transparent',
    badge: 'bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:text-amber-300',
    accentText: 'text-amber-700 dark:text-amber-400',
    chip: 'border-amber-500/15 bg-amber-500/10 text-amber-800 dark:border-amber-400/15 dark:bg-amber-400/10 dark:text-amber-100',
    topLine: 'from-transparent via-amber-500/35 to-transparent dark:via-amber-400/40',
    hoverText: 'hover:text-amber-800 dark:hover:text-amber-300',
    hoverBorder: 'group-hover/link:border-amber-500/60 dark:group-hover/link:border-amber-300/60',
    logoRing: 'ring-amber-500/15 dark:ring-amber-400/20',
  },
  emerald: {
    card: 'from-emerald-500/8 via-transparent to-transparent dark:from-emerald-500/10 dark:via-transparent dark:to-transparent',
    badge: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-300',
    accentText: 'text-emerald-600 dark:text-emerald-400',
    chip: 'border-emerald-500/15 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/15 dark:bg-emerald-400/10 dark:text-emerald-100',
    topLine: 'from-transparent via-emerald-500/35 to-transparent dark:via-emerald-400/40',
    hoverText: 'hover:text-emerald-700 dark:hover:text-emerald-300',
    hoverBorder: 'group-hover/link:border-emerald-500/60 dark:group-hover/link:border-emerald-300/60',
    logoRing: 'ring-emerald-500/15 dark:ring-emerald-400/20',
  },
  violet: {
    card: 'from-violet-500/8 via-transparent to-transparent dark:from-violet-500/10 dark:via-transparent dark:to-transparent',
    badge: 'bg-violet-500/10 text-violet-700 ring-violet-500/20 dark:text-violet-300',
    accentText: 'text-violet-600 dark:text-violet-400',
    chip: 'border-violet-500/15 bg-violet-500/10 text-violet-700 dark:border-violet-400/15 dark:bg-violet-400/10 dark:text-violet-100',
    topLine: 'from-transparent via-violet-500/35 to-transparent dark:via-violet-400/40',
    hoverText: 'hover:text-violet-700 dark:hover:text-violet-300',
    hoverBorder: 'group-hover/link:border-violet-500/60 dark:group-hover/link:border-violet-300/60',
    logoRing: 'ring-violet-500/15 dark:ring-violet-400/20',
  },
  cyan: {
    card: 'from-cyan-500/8 via-transparent to-transparent dark:from-cyan-500/10 dark:via-transparent dark:to-transparent',
    badge: 'bg-cyan-500/10 text-cyan-700 ring-cyan-500/20 dark:text-cyan-300',
    accentText: 'text-cyan-700 dark:text-cyan-400',
    chip: 'border-cyan-500/15 bg-cyan-500/10 text-cyan-700 dark:border-cyan-400/15 dark:bg-cyan-400/10 dark:text-cyan-100',
    topLine: 'from-transparent via-cyan-500/35 to-transparent dark:via-cyan-400/40',
    hoverText: 'hover:text-cyan-700 dark:hover:text-cyan-300',
    hoverBorder: 'group-hover/link:border-cyan-500/60 dark:group-hover/link:border-cyan-300/60',
    logoRing: 'ring-cyan-500/15 dark:ring-cyan-400/20',
  },
  indigo: {
    card: 'from-indigo-500/8 via-transparent to-transparent dark:from-indigo-500/12 dark:via-transparent dark:to-transparent',
    badge: 'bg-indigo-500/10 text-indigo-700 ring-indigo-500/20 dark:text-indigo-300',
    accentText: 'text-indigo-700 dark:text-indigo-400',
    chip: 'border-indigo-500/15 bg-indigo-500/10 text-indigo-700 dark:border-indigo-400/15 dark:bg-indigo-400/10 dark:text-indigo-100',
    topLine: 'from-transparent via-indigo-500/35 to-transparent dark:via-indigo-400/40',
    hoverText: 'hover:text-indigo-700 dark:hover:text-indigo-300',
    hoverBorder: 'group-hover/link:border-indigo-500/60 dark:group-hover/link:border-indigo-300/60',
    logoRing: 'ring-indigo-500/15 dark:ring-indigo-400/20',
  },
};

function getAccentStyles(accent) {
  return ACCENT_STYLES[accent] ?? ACCENT_STYLES.emerald;
}

function ShowcaseCard({ item, t }) {
  const accentStyles = getAccentStyles(item.accent);

  const statusLabel = t(`projects.statusLabels.${item.statusKey}`, { defaultValue: '' });
  const summary = t(`projects.caseStudies.${item.id}.summary`, { defaultValue: '' });
  const readinessNote = t(`projects.caseStudies.${item.id}.readinessNote`, { defaultValue: '' });
  const highlightItems = t(`projects.caseStudies.${item.id}.highlights`, {
    returnObjects: true,
    defaultValue: [],
  });
  const highlights = Array.isArray(highlightItems) ? highlightItems : [];

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white/90 shadow-[0_24px_80px_-48px_rgba(15,23,42,0.24)] transition-all duration-300 hover:-translate-y-0.5 hover:border-slate-300 dark:border-white/10 dark:bg-slate-900/55 dark:shadow-[0_24px_80px_-48px_rgba(15,23,42,0.95)] dark:hover:border-white/20">
      <div className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r ${accentStyles.topLine}`} />
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br opacity-50 ${accentStyles.card}`} />

      {item.screenshotSrc && (
        <div className="relative z-10 aspect-[16/10] overflow-hidden border-b border-slate-200/80 bg-slate-100 dark:border-white/10 dark:bg-slate-950">
          <img
            src={item.screenshotSrc}
            alt={`${item.title} screenshot`}
            width="1280"
            height="800"
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-top"
          />
        </div>
      )}

      <div className="relative z-10 flex flex-1 flex-col p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          {statusLabel ? (
            <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.18em] ring-1 backdrop-blur-sm ${accentStyles.badge}`}>
              {statusLabel}
            </span>
          ) : (
            <span aria-hidden="true" />
          )}
          {item.logoSrc && (
            <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.2rem] ring-1 shadow-[0_18px_40px_-24px_rgba(15,23,42,0.35)] dark:shadow-[0_18px_40px_-24px_rgba(15,23,42,0.95)] ${item.logoTileClass || 'bg-slate-100 dark:bg-slate-950/80'} ${accentStyles.logoRing}`}>
              <img
                src={item.logoSrc}
                alt={`${item.title} logo`}
                loading="lazy"
                className={item.logoClass || 'h-12 w-12 object-contain'}
              />
            </div>
          )}
        </div>

        <div className="mt-6">
          <h3 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-[1.45rem]">
            {item.title}
          </h3>
        </div>

        {summary && (
          <p className="mt-4 max-w-[38ch] text-sm leading-6 text-slate-600 dark:text-slate-300">
            {summary}
          </p>
        )}

        {highlights.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {highlights.slice(0, 2).map((highlight) => (
              <span
                key={highlight}
                className={`inline-flex items-center rounded-full border px-2.5 py-1.5 text-[10px] font-medium tracking-[0.01em] ${accentStyles.chip}`}
              >
                {highlight}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto flex flex-wrap items-end justify-between gap-x-4 gap-y-3 border-t border-slate-200/80 pt-6 dark:border-white/5">
          <div className="min-w-0">
            {readinessNote && (
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {readinessNote}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {item.caseStudyUrl && (
              <a
                href={item.caseStudyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-semibold text-slate-600 transition-colors dark:text-slate-300 ${accentStyles.hoverText}`}
              >
                {t('projects.caseStudyCta')}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
            {item.demoUrl && (
              <a
                href={item.demoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`group/link inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50/90 px-3 py-2 text-[11px] font-semibold text-slate-700 transition-colors dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200 ${accentStyles.hoverText}`}
              >
                {t(item.ctaKey || 'projects.previewBuild')}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

function SecondaryWorkRow({ item, t }) {
  const accentStyles = getAccentStyles(item.accent);
  const statusLabel = t(`projects.statusLabels.${item.statusKey}`, { defaultValue: '' });
  const summary = t(`projects.caseStudies.${item.id}.summary`, { defaultValue: '' });
  const readinessNote = t(`projects.caseStudies.${item.id}.readinessNote`, { defaultValue: '' });

  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-3 border-b border-slate-200/70 py-4 first:pt-0 last:border-0 last:pb-0 dark:border-white/[0.04]">
      {item.logoSrc && (
        <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 ring-1 dark:bg-slate-950/80 ${accentStyles.logoRing}`}>
          <img src={item.logoSrc} alt="" loading="lazy" className={item.logoClass || 'h-7 w-7 object-contain'} />
        </span>
      )}
      <div className="min-w-[14rem] flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h4 className="text-base font-bold text-slate-950 dark:text-white">{item.title}</h4>
          {statusLabel && (
            <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.18em] ring-1 ${accentStyles.badge}`}>
              {statusLabel}
            </span>
          )}
        </div>
        {summary && (
          <p className="mt-2 max-w-[52ch] text-sm leading-6 text-slate-600 dark:text-slate-300">{summary}</p>
        )}
        {readinessNote && (
          <p className="mt-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">{readinessNote}</p>
        )}
      </div>
      {item.caseStudyUrl && (
        <a
          href={item.caseStudyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`mt-0.5 inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-semibold text-slate-600 transition-colors dark:text-slate-300 ${accentStyles.hoverText}`}
        >
          {t('projects.caseStudyCta')}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      )}
    </li>
  );
}

function SectionHeader({ 
  title, 
  isExpanded, 
  onToggle, 
  summary, 
  id,
  showLabel,
  hideLabel
}) {
  return (
    <div className="border-b border-slate-200 dark:border-white/5 pb-6">
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-xl font-bold text-slate-950 dark:text-white">{title}</h3>
        <button
          type="button"
          aria-expanded={isExpanded}
          aria-controls={id}
          onClick={onToggle}
          className="flex items-center gap-2 text-sm font-bold text-slate-500 transition-colors hover:text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-500 dark:hover:text-white"
        >
          {isExpanded ? hideLabel : showLabel}
          <ChevronDown className={`h-4 w-4 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {!isExpanded && summary && (
        <p className="mt-3 text-sm text-slate-500 animate-in fade-in duration-500 dark:text-slate-500">
          {summary}
        </p>
      )}
    </div>
  );
}


function GithubSignal({ t, statsState, activityState, projectsState, profileUrl }) {
  const stats = statsState.response?.data;
  const activity = activityState.response?.data;
  const repoItems = projectsState.response?.data?.slice(0, GITHUB_PROJECTS_MAX_DISPLAY) || [];

  const isActivityLoading = activityState.status === 'loading';
  const isRepoLoading = projectsState.status === 'loading' && repoItems.length === 0;

  const hasLiveActivity = Boolean(activity?.entries?.length);
  const hasLiveRepos = repoItems.length > 0;
  const isCachedOrStale = Boolean(activity && (activityState.response?.cached || activityState.response?.stale));
  const showActivityFallback = !isActivityLoading && !activity;
  const currentYear = new Date().getUTCFullYear();
  const signalMetrics = buildGithubSignalMetrics({
    activeProductCount,
    activityTotals: activity?.totals,
    publicRepos: stats?.publicRepos,
    totalContributionsThisYear: stats?.totalContributionsThisYear,
  });

  let badgeLabel;
  let badgeTone;
  if (isActivityLoading) {
    badgeLabel = t('projects.githubBadgeLoading');
    badgeTone = 'loading';
  } else if (showActivityFallback) {
    badgeLabel = t('projects.githubBadgeFallback');
    badgeTone = 'fallback';
  } else if (isCachedOrStale) {
    badgeLabel = t('projects.githubBadgeCached');
    badgeTone = 'cached';
  } else {
    badgeLabel = t('projects.githubBadgeLive');
    badgeTone = 'live';
  }

  const badgeClass =
    badgeTone === 'live'
      ? 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-300'
      : badgeTone === 'cached'
      ? 'bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:text-amber-300'
      : badgeTone === 'fallback'
      ? 'bg-slate-500/10 text-slate-600 ring-slate-500/15 dark:bg-white/[0.04] dark:text-slate-300 dark:ring-white/10'
      : 'bg-slate-500/10 text-slate-500 ring-slate-500/15 dark:text-slate-400';

  const badgeDot =
    badgeTone === 'live'
      ? 'bg-emerald-500 dark:bg-emerald-400'
      : badgeTone === 'cached'
      ? 'bg-amber-500 dark:bg-amber-400'
      : 'bg-slate-400 dark:bg-slate-500';

  return (
    <div className="mt-8 animate-in fade-in slide-in-from-top-3 duration-500">
      {/* Compact heading row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 ring-1 ring-slate-200 dark:bg-white/[0.04] dark:ring-white/10">
            <Github className="h-3.5 w-3.5 text-slate-700 dark:text-slate-200" aria-hidden="true" />
          </span>
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500 dark:text-slate-500">
            {t('projects.githubSignalKicker')}
          </p>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ring-1 ${badgeClass}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${badgeDot}`} aria-hidden="true" />
          {badgeLabel}
        </span>
      </div>

      {/* Three compact signal cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Card 1 — Recent activity */}
        <div className="rounded-2xl border border-slate-200 bg-white/85 p-4 dark:border-white/5 dark:bg-white/[0.015]">
          <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.22em] text-slate-500 dark:text-slate-500">
            <Activity className="h-3 w-3" aria-hidden="true" />
            {t('projects.githubCardActivity')}
          </div>
          <div className="mt-3.5">
            {isActivityLoading ? (
              <div className="space-y-2">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-6 w-full animate-pulse rounded-md bg-slate-200/80 dark:bg-white/5" />
                ))}
              </div>
            ) : showActivityFallback ? (
              <p className="text-[12px] leading-relaxed text-slate-500 dark:text-slate-400">
                {t('projects.githubActivityUnavailable')}
              </p>
            ) : !hasLiveActivity ? (
              <p className="text-[12px] leading-relaxed text-slate-500 dark:text-slate-400">
                {t('projects.githubTimelineEmpty')}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {activity.entries.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-3 border-b border-slate-200/70 py-1.5 last:border-0 dark:border-white/[0.04]">
                    <a
                      href={entry.targetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="truncate text-[12px] text-slate-700 transition-colors hover:text-cyan-700 dark:text-slate-300 dark:hover:text-cyan-400"
                    >
                      {entry.summary}
                    </a>
                    <span className="shrink-0 text-[9px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-500">
                      {entry.repoName.split('/')[1] || entry.repoName}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Card 2 — Public code */}
        <div className="rounded-2xl border border-slate-200 bg-white/85 p-4 dark:border-white/5 dark:bg-white/[0.015]">
          <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.22em] text-slate-500 dark:text-slate-500">
            <FolderGit2 className="h-3 w-3" aria-hidden="true" />
            {t('projects.githubCardRepos')}
          </div>
          <div className="mt-3.5">
            {isRepoLoading ? (
              <div className="space-y-2">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-14 w-full animate-pulse rounded-md bg-slate-200/80 dark:bg-white/5" />
                ))}
              </div>
            ) : hasLiveRepos ? (
              <ul className="space-y-1">
                {repoItems.map((project) => {
                  const languageColorClass = project.language
                    ? (LANGUAGE_COLORS[project.language] || 'text-slate-500')
                    : 'text-slate-500';
                  return (
                    <li key={project.id}>
                      <a
                        href={project.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group -mx-2 flex items-start justify-between gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                            {project.name}
                          </p>
                          {project.description && (
                            <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                              {project.description}
                            </p>
                          )}
                          <div className="mt-1.5 flex items-center gap-3 text-[10px] text-slate-500 dark:text-slate-500">
                            {project.language && (
                              <span className="flex items-center gap-1">
                                <Circle className={`h-2 w-2 fill-current ${languageColorClass}`} aria-hidden="true" />
                                {project.language}
                              </span>
                            )}
                            <span className="flex items-center gap-1">
                              <Star className="h-2.5 w-2.5" aria-hidden="true" />
                              {project.stargazersCount}
                            </span>
                          </div>
                        </div>
                        <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 transition-colors group-hover:text-slate-900 dark:group-hover:text-white" aria-hidden="true" />
                      </a>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-[12px] leading-relaxed text-slate-500 dark:text-slate-400">
                {t('projects.githubReposUnavailable')}
              </p>
            )}
          </div>
        </div>

        {/* Card 3 — Build momentum */}
        <div className="rounded-2xl border border-slate-200 bg-white/85 p-4 dark:border-white/5 dark:bg-white/[0.015]">
          <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.22em] text-slate-500 dark:text-slate-500">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            {t('projects.githubCardMomentum')}
          </div>
          <div className="mt-3.5">
            <ul className="space-y-2.5">
              {engineeringMomentumThemeKeys.map((theme) => (
                <li key={theme} className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                  <span className="text-[12px] leading-snug text-slate-700 dark:text-slate-300">
                    {t(`projects.githubMomentumFallback.${theme}`)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {signalMetrics.length > 0 && (
        <dl
          style={{ '--metric-cols': Math.min(signalMetrics.length, 5) }}
          className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-[repeat(var(--metric-cols),minmax(0,1fr))] dark:border-white/5 dark:bg-white/5"
        >
          {signalMetrics.map((metric) => (
            <div key={metric.key} className="bg-white/90 px-3 py-2.5 dark:bg-[#07101f]">
              <dt className="text-[8px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-500">
                {t(`projects.githubMetrics.${metric.key}`, { year: currentYear })}
              </dt>
              <dd className="mt-1 text-base font-bold text-slate-950 dark:text-white">{metric.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {/* Footer row */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
        <p className="text-[11px] text-slate-500 dark:text-slate-500">
          {showActivityFallback
            ? t('projects.githubFallbackNote')
            : isCachedOrStale
            ? t('projects.githubCachedNote')
            : t('projects.githubLiveNote')}
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <a
            href={profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 transition-colors hover:text-slate-950 dark:hover:text-white"
          >
            {t('projects.githubOpenProfile')}
            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </a>
          <a
            href={PRODUCT_SHOWCASE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-cyan-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-500 dark:bg-white dark:text-slate-950 dark:hover:bg-cyan-300"
          >
            {t('projects.githubOpenShowcase')}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}


export default function Projects() {
  const { t } = useTranslation();
  const [isProjectsExpanded, setIsProjectsExpanded] = useState(false);
  const [isGithubExpanded, setIsGithubExpanded] = useState(true);
  const [isGithubNearViewport, setIsGithubNearViewport] = useState(false);
  const githubSectionRef = useRef(null);
  const shouldLoadGithub = isGithubExpanded || isGithubNearViewport;

  useEffect(() => {
    const section = githubSectionRef.current;
    if (!section || isGithubNearViewport) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsGithubNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '320px 0px' },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, [isGithubNearViewport]);

  const statsState = useGithubResource(GITHUB_STATS_ENDPOINT, isGithubStatsEnvelope, shouldLoadGithub);
  const activityState = useGithubResource(GITHUB_ACTIVITY_ENDPOINT, isGithubActivityEnvelope, shouldLoadGithub);
  const projectsState = useGithubResource(GITHUB_PROJECTS_ENDPOINT, isGithubProjectsEnvelope, shouldLoadGithub);

  const profileUrl = statsState.response?.data?.profileUrl || getGithubProfileUrl();

  return (
    <section id="projects" className="relative border-t border-slate-200 bg-slate-50 py-16 text-slate-900 sm:py-24 dark:border-white/5 dark:bg-[#030712] dark:text-white">
      <div className="container mx-auto px-6">
        {/* Header */}
        <div className="max-w-3xl">
          <h2 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            {t('projects.title')}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-400">
            {t('projects.subtitle')}
          </p>
        </div>

        {/* Featured work */}
        <div className="mt-12">
          <SectionHeader
            title={t('projects.showcaseTitle')}
            isExpanded={isProjectsExpanded}
            onToggle={() => setIsProjectsExpanded(!isProjectsExpanded)}
            summary={t('projects.summaryProducts')}
            id="side-projects-section"
            showLabel={t('projects.showProjects')}
            hideLabel={t('projects.hideProjects')}
          />

          <div
            id="side-projects-section"
            ref={(node) => {
              if (node) node.inert = !isProjectsExpanded;
            }}
            aria-hidden={!isProjectsExpanded}
            className={`grid transition-all duration-500 ease-in-out ${isProjectsExpanded ? 'grid-rows-[1fr] opacity-100 mt-6' : 'grid-rows-[0fr] opacity-0'}`}
          >
            <div className="overflow-hidden">
              <div className="grid gap-5 md:grid-cols-2">
                {featuredWorkItems.map((item) => (
                  <ShowcaseCard key={item.id} item={item} t={t} />
                ))}
              </div>
              {secondaryWorkItems.length > 0 && (
                <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white/70 p-5 dark:border-white/10 dark:bg-slate-900/40">
                  <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500 dark:text-slate-500">
                    {t('projects.moreWorkTitle')}
                  </p>
                  <ul className="mt-4">
                    {secondaryWorkItems.map((item) => (
                      <SecondaryWorkRow key={item.id} item={item} t={t} />
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Subsection 2: GitHub Activity */}
        <div ref={githubSectionRef} className="mt-12">
          <SectionHeader
            title={t('projects.githubSignalTitle')}
            isExpanded={isGithubExpanded}
            onToggle={() => setIsGithubExpanded(!isGithubExpanded)}
            summary={t('projects.summaryGithub')}
            id="github-activity-section"
            showLabel={t('projects.showActivity')}
            hideLabel={t('projects.hideActivity')}
          />
          
          <div
            id="github-activity-section"
            ref={(node) => {
              if (node) node.inert = !isGithubExpanded;
            }}
            aria-hidden={!isGithubExpanded}
            className={`grid transition-all duration-500 ease-in-out ${isGithubExpanded ? 'grid-rows-[1fr] opacity-100 mt-6' : 'grid-rows-[0fr] opacity-0'}`}
          >
            <div className="overflow-hidden">
              <GithubSignal 
                t={t} 
                statsState={statsState} 
                activityState={activityState} 
                projectsState={projectsState}
                profileUrl={profileUrl} 
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
