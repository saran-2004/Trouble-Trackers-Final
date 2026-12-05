import type { ReactNode } from 'react';
import {
  Bell,
  CheckCircle2,
  Clock,
  ImagePlus,
  Lock,
  Search,
  ShieldCheck,
  Smartphone,
  ThumbsUp,
  Wifi,
  Wrench,
} from 'lucide-react';

// Every landing-page visual is a small, clean mock of the real app UI, drawn
// with Tailwind + Lucide icons. One visual language, no mixed illustration
// styles, nothing to download, and it always matches the actual product.

const Frame = ({ children }: { children: ReactNode }) => (
  <div className="relative w-full aspect-[16/11] rounded-2xl bg-gradient-to-br from-indigo-50 via-white to-violet-50 border border-indigo-100 p-6 sm:p-8 flex items-center justify-center overflow-hidden">
    <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-violet-200/40 blur-2xl" />
    <div className="absolute -bottom-12 -left-12 w-40 h-40 rounded-full bg-indigo-200/40 blur-2xl" />
    <div className="relative w-full max-w-sm">{children}</div>
  </div>
);

const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`bg-white rounded-xl border border-gray-100 shadow-lg shadow-indigo-900/5 ${className}`}>
    {children}
  </div>
);

const StatusPill = ({ tone, label }: { tone: 'amber' | 'blue' | 'emerald'; label: string }) => {
  const tones = {
    amber: 'bg-amber-50 text-amber-700',
    blue: 'bg-blue-50 text-blue-700',
    emerald: 'bg-emerald-50 text-emerald-700',
  };
  return <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${tones[tone]}`}>{label}</span>;
};

export const QuickReportingMockup = () => (
  <Frame>
    <Card className="p-5 space-y-3">
      <p className="text-sm font-semibold text-gray-900">New complaint</p>
      <div className="h-9 rounded-lg border border-gray-200 px-3 flex items-center text-xs text-gray-700">
        Ceiling fan not working
      </div>
      <div className="flex gap-2">
        <span className="text-xs px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 font-medium">Maintenance</span>
        <span className="text-xs px-2.5 py-1 rounded-full bg-gray-100 text-gray-500">Room B-204</span>
      </div>
      <div className="h-14 rounded-lg border-2 border-dashed border-indigo-200 flex items-center justify-center gap-2 text-xs text-indigo-500">
        <ImagePlus className="w-4 h-4" /> Add photos
      </div>
      <div className="h-9 rounded-lg bg-gradient-to-r from-indigo-500 to-violet-600 text-white text-xs font-semibold flex items-center justify-center">
        Submit complaint
      </div>
    </Card>
  </Frame>
);

export const NotificationsMockup = () => (
  <Frame>
    <div className="space-y-3">
      {[
        { icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50', title: 'Complaint resolved', body: '"Wi-Fi down in Block B" is fixed' },
        { icon: Wrench, color: 'text-amber-600 bg-amber-50', title: 'Assigned to staff', body: 'Electrician is on the way' },
        { icon: Bell, color: 'text-indigo-600 bg-indigo-50', title: 'Complaint received', body: 'We have emailed you a copy' },
      ].map(({ icon: Icon, color, title, body }, i) => (
        <Card key={title} className={`p-3.5 flex items-start gap-3 ${i === 0 ? '' : 'opacity-90'}`}>
          <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${color}`}>
            <Icon className="w-4 h-4" />
          </span>
          <div>
            <p className="text-xs font-semibold text-gray-900">{title}</p>
            <p className="text-[11px] text-gray-500">{body}</p>
          </div>
        </Card>
      ))}
    </div>
  </Frame>
);

export const AnalyticsMockup = () => (
  <Frame>
    <Card className="p-5">
      <div className="grid grid-cols-3 gap-2 mb-4">
        {[
          { label: 'Pending', value: 12, cls: 'border-amber-400' },
          { label: 'In progress', value: 8, cls: 'border-blue-400' },
          { label: 'Resolved', value: 41, cls: 'border-emerald-400' },
        ].map((s) => (
          <div key={s.label} className={`border-l-4 ${s.cls} bg-gray-50 rounded-md px-2 py-1.5`}>
            <p className="text-[10px] text-gray-500">{s.label}</p>
            <p className="text-base font-bold text-gray-900">{s.value}</p>
          </div>
        ))}
      </div>
      <div className="flex items-end gap-2 h-24">
        {[40, 65, 35, 80, 55, 90, 60].map((h, i) => (
          <div key={i} className="flex-1 rounded-t-md bg-gradient-to-t from-indigo-500 to-violet-400" style={{ height: `${h}%` }} />
        ))}
      </div>
      <p className="text-[11px] text-gray-400 mt-2">Complaints this week</p>
    </Card>
  </Frame>
);

export const VotingMockup = () => (
  <Frame>
    <div className="space-y-3">
      {[
        { icon: Wifi, title: 'Wi-Fi slow after 10 PM', votes: 42, tone: 'blue' as const, status: 'In progress' },
        { icon: Wrench, title: 'Water cooler leaking, 2nd floor', votes: 18, tone: 'amber' as const, status: 'Pending' },
      ].map(({ icon: Icon, title, votes, tone, status }, i) => (
        <Card key={title} className="p-4 flex items-center gap-3">
          <span className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Icon className="w-4 h-4" />
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-gray-900 truncate">{title}</p>
            <StatusPill tone={tone} label={status} />
          </div>
          <span
            className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg ${
              i === 0 ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600'
            }`}
          >
            <ThumbsUp className="w-3.5 h-3.5" /> {votes}
          </span>
        </Card>
      ))}
    </div>
  </Frame>
);

export const SecurityMockup = () => (
  <Frame>
    <Card className="p-5">
      <div className="flex items-center gap-3 mb-4">
        <span className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
          <ShieldCheck className="w-5 h-5" />
        </span>
        <div>
          <p className="text-sm font-semibold text-gray-900">Signed in securely</p>
          <p className="text-[11px] text-gray-500">JWT session, auto-renewed</p>
        </div>
      </div>
      {[
        { role: 'Student', access: 'Own complaints + voting' },
        { role: 'Admin', access: 'Assigned category' },
        { role: 'Super admin', access: 'Users and all complaints' },
      ].map((r) => (
        <div key={r.role} className="flex items-center justify-between py-2 border-t border-gray-100 text-xs">
          <span className="flex items-center gap-2 font-medium text-gray-700">
            <Lock className="w-3.5 h-3.5 text-indigo-500" /> {r.role}
          </span>
          <span className="text-gray-500">{r.access}</span>
        </div>
      ))}
    </Card>
  </Frame>
);

export const MobileMockup = () => (
  <Frame>
    <div className="flex items-end justify-center gap-4">
      <div className="w-36 rounded-[1.75rem] bg-gray-900 p-2 shadow-xl">
        <div className="rounded-[1.4rem] bg-white overflow-hidden">
          <div className="bg-gradient-to-r from-indigo-500 to-violet-600 px-3 py-2.5 text-white text-[10px] font-semibold flex items-center justify-between">
            My complaints <Smartphone className="w-3 h-3" />
          </div>
          <div className="p-2 space-y-1.5">
            <div className="h-6 rounded-md bg-gray-100 flex items-center gap-1 px-2 text-[9px] text-gray-400">
              <Search className="w-2.5 h-2.5" /> Search
            </div>
            {[
              { t: 'Fan not working', s: 'amber' as const, l: 'Pending' },
              { t: 'Mess food cold', s: 'blue' as const, l: 'In progress' },
              { t: 'Lights in corridor', s: 'emerald' as const, l: 'Resolved' },
            ].map((c) => (
              <div key={c.t} className="rounded-md border border-gray-100 p-1.5">
                <p className="text-[9px] font-semibold text-gray-800 truncate">{c.t}</p>
                <StatusPill tone={c.s} label={c.l} />
              </div>
            ))}
          </div>
        </div>
      </div>
      <Card className="hidden sm:block p-3 w-36 mb-6">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-indigo-500" />
          <p className="text-[10px] text-gray-600">Updated 2 min ago</p>
        </div>
      </Card>
    </div>
  </Frame>
);
