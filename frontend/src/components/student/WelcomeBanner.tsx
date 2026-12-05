import { PlusCircle, type LucideIcon } from 'lucide-react';
import { STATUS_META } from './domainStyles';

interface WelcomeBannerProps {
  name: string;
  complaints: any[];
  // Student default: "Submit a Complaint". Admins pass their own text/action.
  onSubmitClick?: () => void;
  actionLabel?: string;
  actionIcon?: LucideIcon;
  message?: string;
  badge?: string;
}

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

// Donut chart in plain SVG: each status is one circle whose stroke-dasharray
// draws its share of the ring. No chart library needed.
function StatusDonut({ complaints }: { complaints: any[] }) {
  const total = complaints.length;
  const order = ['resolved', 'in-progress', 'pending', 'rejected'];
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;

  const resolved = complaints.filter((x) => x.status === 'resolved').length;
  const rate = total ? Math.round((resolved / total) * 100) : 0;

  return (
    <div className="flex items-center gap-6">
      <div className="relative w-36 h-36 flex-shrink-0">
        <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
          <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="12" />
          {total > 0 &&
            order.map((status) => {
              const n = complaints.filter((x) => x.status === status).length;
              if (!n) return null;
              const len = (n / total) * c;
              const el = (
                <circle
                  key={status}
                  cx="60"
                  cy="60"
                  r={r}
                  fill="none"
                  stroke={STATUS_META[status].hex}
                  strokeWidth="12"
                  strokeDasharray={`${len} ${c - len}`}
                  strokeDashoffset={-offset}
                  className="transition-all duration-700"
                />
              );
              offset += len;
              return el;
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
          <span className="text-3xl font-bold leading-none">{rate}%</span>
          <span className="text-[11px] text-indigo-100 mt-1">resolved</span>
        </div>
      </div>

      <ul className="space-y-2 text-sm">
        {order.map((status) => (
          <li key={status} className="flex items-center gap-2 text-indigo-50">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: STATUS_META[status].hex }} />
            <span className="w-20">{STATUS_META[status].label}</span>
            <span className="font-semibold text-white tabular-nums">
              {complaints.filter((x) => x.status === status).length}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function WelcomeBanner({
  name,
  complaints,
  onSubmitClick,
  actionLabel = 'Submit a Complaint',
  actionIcon: ActionIcon = PlusCircle,
  message,
  badge,
}: WelcomeBannerProps) {
  const open = complaints.filter((c) => c.status === 'pending' || c.status === 'in-progress').length;
  const firstName = name.split(' ')[0];

  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-700 p-7 sm:p-9 text-white shadow-xl shadow-indigo-500/25 animate-fade-up">
      {/* decorative layers */}
      <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:22px_22px]" />
      <div className="absolute -top-20 -right-16 w-72 h-72 rounded-full bg-fuchsia-400/30 blur-3xl" />
      <div className="absolute -bottom-24 left-1/3 w-72 h-72 rounded-full bg-indigo-300/30 blur-3xl" />

      <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
        <div className="max-w-xl">
          <p className="text-indigo-100 text-sm font-medium flex items-center gap-2">
            {greeting()} 👋
            {badge && (
              <span className="text-[11px] font-semibold uppercase tracking-wider bg-white/15 ring-1 ring-white/25 px-2 py-0.5 rounded-full">
                {badge}
              </span>
            )}
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mt-1" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
            {firstName ? `Hi, ${firstName}!` : 'Welcome back!'}
          </h1>
          <p className="text-indigo-100 mt-3 leading-relaxed">
            {message ?? (complaints.length === 0
              ? 'Spotted a problem in your hostel? Report it and follow every step until it is fixed.'
              : open > 0
                ? `You have ${open} open complaint${open === 1 ? '' : 's'}. We will notify you the moment anything changes.`
                : 'All your complaints are closed. Nice! Report anything new below.')}
          </p>
          {onSubmitClick && (
          <button
            onClick={onSubmitClick}
            className="mt-6 inline-flex items-center gap-2 bg-white text-indigo-700 px-5 py-3 rounded-xl font-semibold shadow-lg shadow-indigo-900/20 hover:-translate-y-0.5 hover:shadow-xl transition-all duration-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-white/50"
          >
            <ActionIcon className="w-5 h-5" />
            {actionLabel}
          </button>
          )}
        </div>

        <div className="rounded-2xl bg-white/10 ring-1 ring-white/20 backdrop-blur-md p-5">
          <StatusDonut complaints={complaints} />
        </div>
      </div>
    </section>
  );
}
