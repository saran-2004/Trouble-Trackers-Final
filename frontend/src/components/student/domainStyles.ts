import {
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
  Wifi,
  Wrench,
  Tag,
  type LucideIcon,
} from 'lucide-react';

// One colour + icon per complaint domain, so a card is recognisable at a glance.
// Full class names are written out so Tailwind keeps them in the build.
export interface DomainStyle {
  icon: LucideIcon;
  accent: string; // left accent bar
  badge: string; // icon badge
  chip: string; // small text chip
}

export const DOMAIN_STYLES: Record<string, DomainStyle> = {
  Maintenance: { icon: Wrench, accent: 'from-orange-400 to-amber-500', badge: 'bg-orange-50 text-orange-600 ring-orange-100', chip: 'bg-orange-50 text-orange-700' },
  Cleanliness: { icon: Sparkles, accent: 'from-teal-400 to-emerald-500', badge: 'bg-teal-50 text-teal-600 ring-teal-100', chip: 'bg-teal-50 text-teal-700' },
  Food: { icon: UtensilsCrossed, accent: 'from-rose-400 to-pink-500', badge: 'bg-rose-50 text-rose-600 ring-rose-100', chip: 'bg-rose-50 text-rose-700' },
  Internet: { icon: Wifi, accent: 'from-sky-400 to-blue-500', badge: 'bg-sky-50 text-sky-600 ring-sky-100', chip: 'bg-sky-50 text-sky-700' },
  Security: { icon: ShieldCheck, accent: 'from-violet-400 to-indigo-500', badge: 'bg-violet-50 text-violet-600 ring-violet-100', chip: 'bg-violet-50 text-violet-700' },
};

export const DEFAULT_DOMAIN_STYLE: DomainStyle = {
  icon: Tag,
  accent: 'from-gray-300 to-gray-400',
  badge: 'bg-gray-50 text-gray-600 ring-gray-100',
  chip: 'bg-gray-100 text-gray-700',
};

export const getDomainStyle = (domain?: string) =>
  (domain && DOMAIN_STYLES[domain]) || DEFAULT_DOMAIN_STYLE;

// Status colours shared by chips, the donut and the stat cards
export const STATUS_META: Record<string, { label: string; chip: string; dot: string; hex: string }> = {
  pending: { label: 'Pending', chip: 'bg-amber-50 text-amber-700 ring-amber-200', dot: 'bg-amber-500', hex: '#f59e0b' },
  'in-progress': { label: 'In Progress', chip: 'bg-blue-50 text-blue-700 ring-blue-200', dot: 'bg-blue-500', hex: '#3b82f6' },
  resolved: { label: 'Resolved', chip: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500', hex: '#10b981' },
  rejected: { label: 'Rejected', chip: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500', hex: '#f43f5e' },
};

export const timeAgo = (iso?: string) => {
  if (!iso) return '';
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return new Date(iso).toLocaleDateString();
};

export const initials = (name?: string) =>
  (name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
