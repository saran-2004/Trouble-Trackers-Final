import React from 'react';
import type { LucideIcon } from 'lucide-react';

export type StatTone = 'indigo' | 'amber' | 'blue' | 'emerald' | 'rose';

interface StatItem {
  label: string;
  value: number;
  tone: StatTone;
  icon: LucideIcon;
}

interface StatsGridProps {
  stats: StatItem[];
}

// Clean white cards: a coloured left border and a light-tinted icon badge carry
// the status colour, so the number itself stays the most readable thing.
// Full class names are written out so Tailwind keeps them in the build.
const TONES: Record<StatTone, { border: string; badge: string }> = {
  indigo: { border: 'border-l-indigo-500', badge: 'bg-indigo-50 text-indigo-600' },
  amber: { border: 'border-l-amber-500', badge: 'bg-amber-50 text-amber-700' },
  blue: { border: 'border-l-blue-500', badge: 'bg-blue-50 text-blue-700' },
  emerald: { border: 'border-l-emerald-500', badge: 'bg-emerald-50 text-emerald-700' },
  rose: { border: 'border-l-rose-500', badge: 'bg-rose-50 text-rose-700' },
};

const StatsGrid: React.FC<StatsGridProps> = ({ stats }) => (
  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
    {stats.map(({ label, value, tone, icon: Icon }) => (
      <div
        key={label}
        className={`bg-white rounded-xl border border-gray-100 border-l-4 ${TONES[tone].border} p-4 shadow-sm`}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-gray-500">{label}</p>
          <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${TONES[tone].badge}`}>
            <Icon className="w-4 h-4" />
          </span>
        </div>
        <p className="text-3xl font-bold text-gray-900 mt-2 tabular-nums">{value}</p>
      </div>
    ))}
  </div>
);

export default StatsGrid;
