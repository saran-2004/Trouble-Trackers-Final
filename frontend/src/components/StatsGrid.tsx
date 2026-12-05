import React from 'react';
import type { LucideIcon } from 'lucide-react';

export type StatTone = 'indigo' | 'amber' | 'blue' | 'emerald' | 'rose';

interface StatItem {
  label: string;
  value: number;
  tone: StatTone;
  icon: LucideIcon;
  hint?: string;
}

interface StatsGridProps {
  stats: StatItem[];
}

// White cards with depth: a gradient icon badge carries the status colour,
// a soft tinted glow appears on hover, and the number stays the hero.
// Full class names are written out so Tailwind keeps them in the build.
const TONES: Record<StatTone, { badge: string; glow: string; bar: string }> = {
  indigo: { badge: 'from-indigo-500 to-violet-600 shadow-indigo-500/30', glow: 'group-hover:shadow-indigo-500/15', bar: 'bg-indigo-500' },
  amber: { badge: 'from-amber-400 to-orange-500 shadow-amber-500/30', glow: 'group-hover:shadow-amber-500/15', bar: 'bg-amber-500' },
  blue: { badge: 'from-sky-400 to-blue-600 shadow-blue-500/30', glow: 'group-hover:shadow-blue-500/15', bar: 'bg-blue-500' },
  emerald: { badge: 'from-emerald-400 to-teal-600 shadow-emerald-500/30', glow: 'group-hover:shadow-emerald-500/15', bar: 'bg-emerald-500' },
  rose: { badge: 'from-rose-400 to-pink-600 shadow-rose-500/30', glow: 'group-hover:shadow-rose-500/15', bar: 'bg-rose-500' },
};

const StatsGrid: React.FC<StatsGridProps> = ({ stats }) => {
  const total = Math.max(1, stats[0]?.value ?? 1);
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
      {stats.map(({ label, value, tone, icon: Icon }, i) => (
        <div
          key={label}
          className={`group relative bg-white/90 backdrop-blur rounded-2xl border border-white p-5 shadow-md shadow-gray-200/60 hover:-translate-y-1 hover:shadow-xl ${TONES[tone].glow} transition-all duration-300 animate-fade-up`}
          style={{ animationDelay: `${i * 60}ms` }}
        >
          <div className="flex items-start justify-between gap-2">
            <span className={`w-10 h-10 rounded-xl bg-gradient-to-br ${TONES[tone].badge} text-white flex items-center justify-center shadow-lg`}>
              <Icon className="w-5 h-5" />
            </span>
            <p className="text-3xl font-extrabold text-gray-900 tabular-nums leading-none">{value}</p>
          </div>
          <p className="text-sm font-medium text-gray-500 mt-4">{label}</p>
          {/* share of total (the first card is the total itself) */}
          <div className="mt-2 h-1.5 rounded-full bg-gray-100 overflow-hidden">
            <div
              className={`h-full rounded-full ${TONES[tone].bar} transition-all duration-700`}
              style={{ width: `${i === 0 ? (value > 0 ? 100 : 0) : Math.round((value / total) * 100)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};

export default StatsGrid;
