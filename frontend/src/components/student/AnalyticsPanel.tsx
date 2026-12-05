import { useMemo } from 'react';
import { BarChart3, CalendarDays, Flame, ThumbsUp, Timer, TrendingUp } from 'lucide-react';
import { getDomainStyle, STATUS_META } from './domainStyles';

interface AnalyticsPanelProps {
  complaints: any[]; // everything the student can see (own + community)
  myIds?: Set<string>;
  title?: string;
  subtitle?: string;
}

const DOMAINS = ['Maintenance', 'Cleanliness', 'Food', 'Internet', 'Security'];
const DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

const formatDuration = (ms: number) => {
  const hours = ms / 3_600_000;
  if (hours < 1) return `${Math.max(1, Math.round(ms / 60000))} min`;
  if (hours < 48) return `${Math.round(hours)} h`;
  return `${(hours / 24).toFixed(1)} days`;
};

const Panel = ({ title, subtitle, icon: Icon, children, className = '' }: any) => (
  <div className={`flex flex-col bg-white/90 backdrop-blur rounded-2xl border border-white shadow-md shadow-gray-200/60 p-5 sm:p-6 animate-fade-up ${className}`}>
    <div className="flex items-center gap-3 mb-5">
      <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
        <Icon className="w-[18px] h-[18px]" />
      </span>
      <div>
        <h3 className="font-semibold text-gray-900 leading-tight">{title}</h3>
        {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
      </div>
    </div>
    {children}
  </div>
);

// All numbers are computed in the browser from the complaints already loaded,
// with useMemo so they only recompute when the list changes.
export default function AnalyticsPanel({
  complaints,
  myIds = new Set<string>(),
  title = 'Hostel analytics',
  subtitle = 'Live numbers from every complaint you can see',
}: AnalyticsPanelProps) {
  const stats = useMemo(() => {
    const today = startOfDay(new Date());

    // 1) complaints per day for the last 14 days
    const days = Array.from({ length: DAYS }, (_, i) => {
      const start = today - (DAYS - 1 - i) * DAY_MS;
      return { start, total: 0, mine: 0 };
    });
    complaints.forEach((c) => {
      const t = startOfDay(new Date(c.createdAt));
      const idx = Math.round((t - days[0].start) / DAY_MS);
      if (idx >= 0 && idx < DAYS) {
        days[idx].total += 1;
        if (myIds.has(String(c._id))) days[idx].mine += 1;
      }
    });
    const thisWeek = days.slice(-7).reduce((s, d) => s + d.total, 0);
    const lastWeek = days.slice(0, 7).reduce((s, d) => s + d.total, 0);

    // 2) complaints per domain, biggest first
    const byDomain = DOMAINS.map((d) => ({
      domain: d,
      count: complaints.filter((c) => c.domain === d).length,
      open: complaints.filter((c) => c.domain === d && (c.status === 'pending' || c.status === 'in-progress')).length,
    })).sort((a, b) => b.count - a.count);

    // 3) average time from submitted to resolved (needs resolvedAt)
    const resolvedTimes = complaints
      .filter((c) => c.status === 'resolved' && c.resolvedAt && c.createdAt)
      .map((c) => new Date(c.resolvedAt).getTime() - new Date(c.createdAt).getTime())
      .filter((ms) => ms > 0);
    const avgResolution = resolvedTimes.length
      ? resolvedTimes.reduce((a, b) => a + b, 0) / resolvedTimes.length
      : null;

    const resolvedCount = complaints.filter((c) => c.status === 'resolved').length;
    const resolutionRate = complaints.length ? Math.round((resolvedCount / complaints.length) * 100) : 0;

    // 4) most upvoted open issues
    const votesOf = (c: any) => c.votes ?? (c.votedBy || []).length;
    const topVoted = complaints
      .filter((c) => c.status !== 'resolved' && c.status !== 'rejected' && votesOf(c) > 0)
      .sort((a, b) => votesOf(b) - votesOf(a))
      .slice(0, 4)
      .map((c) => ({ ...c, voteCount: votesOf(c) }));

    return { days, thisWeek, lastWeek, byDomain, avgResolution, resolvedSamples: resolvedTimes.length, resolutionRate, topVoted };
  }, [complaints, myIds]);

  const maxDay = Math.max(1, ...stats.days.map((d) => d.total));
  const maxDomain = Math.max(1, ...stats.byDomain.map((d) => d.count));
  const weekDelta = stats.thisWeek - stats.lastWeek;

  const kpis = [
    {
      icon: Timer,
      label: 'Avg. resolution time',
      value: stats.avgResolution ? formatDuration(stats.avgResolution) : 'n/a',
      hint: stats.resolvedSamples ? `from ${stats.resolvedSamples} resolved` : 'no resolved complaints yet',
    },
    {
      icon: TrendingUp,
      label: 'Hostel resolution rate',
      value: `${stats.resolutionRate}%`,
      hint: `${complaints.length} complaints tracked`,
    },
    {
      icon: CalendarDays,
      label: 'Reported this week',
      value: String(stats.thisWeek),
      hint:
        weekDelta === 0
          ? 'same as last week'
          : `${weekDelta > 0 ? '+' : ''}${weekDelta} vs last week`,
    },
  ];

  return (
    <section aria-labelledby="analytics-title" className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <h2 id="analytics-title" className="text-lg font-bold text-gray-900">{title}</h2>
          <p className="text-sm text-gray-500">{subtitle}</p>
        </div>
      </div>

      {/* KPI tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {kpis.map(({ icon: Icon, label, value, hint }, i) => (
          <div
            key={label}
            className="bg-white/90 backdrop-blur rounded-2xl border border-white shadow-md shadow-gray-200/60 p-5 flex items-center gap-4 animate-fade-up"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/30 flex-shrink-0">
              <Icon className="w-6 h-6" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-gray-500">{label}</p>
              <p className="text-2xl font-extrabold text-gray-900 leading-tight">{value}</p>
              <p className="text-xs text-gray-400 truncate">{hint}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-5 gap-4">
        {/* trend */}
        <Panel title="Complaints over time" subtitle="New complaints per day, last 14 days" icon={BarChart3} className="lg:col-span-3">
          <div className="relative flex-1 min-h-[11rem] mt-2">
            {/* recessive gridlines */}
            {[0, 0.5, 1].map((f) => (
              <div key={f} className="absolute left-6 right-0 border-t border-dashed border-gray-100" style={{ bottom: `${f * 100}%` }}>
                {/* label only whole-number ticks */}
                {Number.isInteger(maxDay * f) && (
                  <span className="absolute -left-6 -top-2 text-[10px] text-gray-400 w-5 text-right">{maxDay * f}</span>
                )}
              </div>
            ))}
            <div className="absolute left-7 right-0 top-0 bottom-0 flex items-end gap-[2px]">
              {stats.days.map((d) => {
                const date = new Date(d.start);
                const label = date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
                return (
                  <div key={d.start} className="group relative flex-1 h-full flex items-end justify-center">
                    <div
                      className="w-full max-w-[22px] rounded-t-[4px] bg-indigo-500 group-hover:bg-violet-600 transition-colors"
                      style={{ height: `${(d.total / maxDay) * 100}%`, minHeight: d.total ? 4 : 0 }}
                    />
                    {/* tooltip */}
                    <div className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-gray-900 text-white text-[11px] px-2.5 py-1.5 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                      <p className="font-semibold">{label}</p>
                      <p>{d.total} complaint{d.total === 1 ? '' : 's'}{d.mine ? ` (${d.mine} yours)` : ''}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="flex justify-between pl-7 mt-2 text-[10px] text-gray-400">
            <span>{new Date(stats.days[0].start).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
            <span>Today</span>
          </div>
        </Panel>

        {/* by domain */}
        <Panel title="Complaints by domain" subtitle="Total, with how many are still open" icon={BarChart3} className="lg:col-span-2">
          <ul className="space-y-3.5">
            {stats.byDomain.map(({ domain, count, open }) => {
              const style = getDomainStyle(domain);
              const Icon = style.icon;
              return (
                <li key={domain} className="group">
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="flex items-center gap-2 text-gray-700">
                      <span className={`w-6 h-6 rounded-md flex items-center justify-center ${style.badge}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      {domain}
                    </span>
                    <span className="text-gray-900 font-semibold tabular-nums">
                      {count}
                      <span className="text-gray-400 font-normal text-xs ml-1">({open} open)</span>
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-gray-100 overflow-hidden flex gap-[2px]">
                    <div
                      className="h-full rounded-l-full bg-indigo-500 transition-all duration-700"
                      style={{ width: `${((count - open) / maxDomain) * 100}%` }}
                      title={`${count - open} closed`}
                    />
                    <div
                      className="h-full rounded-r-full bg-indigo-300 transition-all duration-700"
                      style={{ width: `${(open / maxDomain) * 100}%` }}
                      title={`${open} open`}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="flex items-center gap-4 mt-4 text-[11px] text-gray-500">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-indigo-500" /> Closed</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-indigo-300" /> Open</span>
          </div>
        </Panel>
      </div>

      {/* top upvoted */}
      <Panel title="Most upvoted open issues" subtitle="What the hostel cares about most right now" icon={Flame}>
        {stats.topVoted.length === 0 ? (
          <p className="text-sm text-gray-500">No upvoted open issues yet.</p>
        ) : (
          <ol className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {stats.topVoted.map((c, i) => {
              const style = getDomainStyle(c.domain);
              const Icon = style.icon;
              const status = STATUS_META[c.status] ?? STATUS_META.pending;
              return (
                <li key={c._id} className="min-w-0 flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50/60 px-3.5 py-3">
                  <span className="text-sm font-bold text-gray-400 w-4">{i + 1}</span>
                  <span className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${style.badge}`}>
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">{c.title}</p>
                    <p className="text-xs text-gray-500 flex items-center gap-1.5">
                      <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} /> {status.label} · {c.domain}
                    </p>
                  </div>
                  <span className="flex items-center gap-1 text-sm font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg">
                    <ThumbsUp className="w-3.5 h-3.5" /> {c.voteCount}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </Panel>
    </section>
  );
}
