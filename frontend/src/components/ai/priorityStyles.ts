import { AlertOctagon, ArrowDown, ArrowUp, Minus, type LucideIcon } from 'lucide-react';

// One colour + icon per AI priority. Full class names so Tailwind keeps them.
export const PRIORITY_META: Record<string, { label: string; icon: LucideIcon; chip: string }> = {
  urgent: { label: 'Urgent', icon: AlertOctagon, chip: 'bg-rose-50 text-rose-700 ring-rose-200' },
  high: { label: 'High', icon: ArrowUp, chip: 'bg-orange-50 text-orange-700 ring-orange-200' },
  medium: { label: 'Medium', icon: Minus, chip: 'bg-amber-50 text-amber-700 ring-amber-200' },
  low: { label: 'Low', icon: ArrowDown, chip: 'bg-slate-50 text-slate-600 ring-slate-200' },
};

export const getPriorityMeta = (priority?: string) => PRIORITY_META[priority ?? ''] ?? PRIORITY_META.medium;
