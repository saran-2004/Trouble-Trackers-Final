import { Bell, LogOut, PlusCircle, Search, ThumbsUp } from 'lucide-react';

// A static, slightly angled mock of the real Student Dashboard for the hero.
// Visitors see what the product looks like before they log in.
export default function DashboardPreview() {
  const stats = [
    { label: 'Total', value: 6, border: 'border-l-indigo-400' },
    { label: 'Pending', value: 2, border: 'border-l-amber-400' },
    { label: 'In progress', value: 1, border: 'border-l-blue-400' },
    { label: 'Resolved', value: 3, border: 'border-l-emerald-400' },
  ];
  const complaints = [
    { title: 'Wi-Fi drops every evening', domain: 'Internet', status: 'In progress', tone: 'bg-blue-50 text-blue-700', votes: 24 },
    { title: 'Bathroom tap leaking, B-block', domain: 'Maintenance', status: 'Pending', tone: 'bg-amber-50 text-amber-700', votes: 9 },
    { title: 'Corridor lights fixed', domain: 'Maintenance', status: 'Resolved', tone: 'bg-emerald-50 text-emerald-700', votes: 15 },
  ];

  return (
    <div className="relative w-full max-w-xl mx-auto [perspective:1600px]" aria-hidden="true">
      <div className="rounded-2xl bg-white shadow-2xl shadow-indigo-950/40 ring-1 ring-white/20 overflow-hidden transition-transform duration-700 [transform:rotateY(-10deg)_rotateX(6deg)] hover:[transform:rotateY(0deg)_rotateX(0deg)]">
        {/* window bar */}
        <div className="flex items-center gap-1.5 px-4 py-2.5 bg-gray-50 border-b border-gray-100">
          <span className="w-2.5 h-2.5 rounded-full bg-red-300" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-300" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-300" />
          <span className="ml-3 text-[10px] text-gray-400">trouble-trackers / student dashboard</span>
        </div>

        {/* app header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
          <p className="text-sm font-bold text-gray-900">Student Dashboard</p>
          <div className="flex items-center gap-3 text-gray-500">
            <span className="relative">
              <Bell className="w-4 h-4" />
              <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-violet-600 text-[7px] text-white flex items-center justify-center">2</span>
            </span>
            <LogOut className="w-4 h-4" />
          </div>
        </div>

        <div className="p-5 space-y-4 bg-gray-50/60">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-white bg-gradient-to-r from-indigo-500 to-violet-600 px-3 py-1.5 rounded-lg">
              <PlusCircle className="w-3.5 h-3.5" /> Submit Complaint
            </span>
            <span className="flex-1 flex items-center gap-1.5 text-[11px] text-gray-400 bg-white border border-gray-200 px-3 py-1.5 rounded-lg">
              <Search className="w-3.5 h-3.5" /> Search complaints
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {stats.map((s) => (
              <div key={s.label} className={`bg-white rounded-lg border border-gray-100 border-l-4 ${s.border} px-2.5 py-2`}>
                <p className="text-[9px] text-gray-500">{s.label}</p>
                <p className="text-lg font-bold text-gray-900 leading-tight">{s.value}</p>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            {complaints.map((c) => (
              <div key={c.title} className="bg-white rounded-lg border border-gray-100 px-3 py-2.5 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-semibold text-gray-900 truncate">{c.title}</p>
                  <p className="text-[9px] text-gray-400">{c.domain}</p>
                </div>
                <span className={`text-[9px] font-semibold px-2 py-0.5 rounded-full ${c.tone}`}>{c.status}</span>
                <span className="flex items-center gap-1 text-[10px] text-gray-500">
                  <ThumbsUp className="w-3 h-3" /> {c.votes}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
