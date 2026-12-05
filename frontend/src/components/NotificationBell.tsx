import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Bell, CheckCircle2, Info } from 'lucide-react';

interface NotificationItem {
  _id?: string;
  title: string;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
  isRead: boolean;
  createdAt?: string;
}

interface NotificationBellProps {
  notifications: NotificationItem[];
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
}

const TYPE_STYLES: Record<NotificationItem['type'], { icon: typeof Info; badge: string }> = {
  success: { icon: CheckCircle2, badge: 'bg-emerald-50 text-emerald-600' },
  warning: { icon: AlertCircle, badge: 'bg-amber-50 text-amber-600' },
  error: { icon: AlertCircle, badge: 'bg-rose-50 text-rose-600' },
  info: { icon: Info, badge: 'bg-indigo-50 text-indigo-600' },
};

// "5 min ago" style timestamps read faster than full dates in a dropdown
const timeAgo = (iso?: string) => {
  if (!iso) return '';
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(iso).toLocaleDateString();
};

// Bell icon in the header with an unread badge. Clicking opens a dropdown,
// so notifications no longer take a permanent column away from the complaints.
export default function NotificationBell({
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const unread = notifications.filter((n) => !n.isRead);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications, ${unread.length} unread`}
        aria-expanded={open}
        className="relative p-2.5 rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors"
      >
        <Bell className="w-5 h-5" />
        {unread.length > 0 && (
          <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-violet-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
            {unread.length > 9 ? '9+' : unread.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden z-50">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <div>
              <p className="font-semibold text-gray-900">Notifications</p>
              <p className="text-xs text-gray-500">{unread.length} unread</p>
            </div>
            {unread.length > 0 && (
              <button
                onClick={onMarkAllAsRead}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Mark all as read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {unread.length === 0 ? (
              <div className="py-10 text-center">
                <span className="mx-auto mb-3 w-12 h-12 rounded-full bg-indigo-50 text-indigo-500 flex items-center justify-center">
                  <Bell className="w-5 h-5" />
                </span>
                <p className="text-sm font-medium text-gray-700">You're all caught up</p>
                <p className="text-xs text-gray-400 mt-1">No unread notifications</p>
              </div>
            ) : (
              <ul className="divide-y divide-gray-100">
                {unread.map((n) => {
                  const { icon: Icon, badge } = TYPE_STYLES[n.type] ?? TYPE_STYLES.info;
                  return (
                    <li key={n._id || n.createdAt} className="flex gap-3 px-4 py-3 hover:bg-gray-50">
                      <span className={`w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center ${badge}`}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-900">{n.title || 'Notification'}</p>
                        <p className="text-xs text-gray-600 mt-0.5 leading-relaxed">{n.message}</p>
                        <div className="flex items-center justify-between mt-1.5">
                          <span className="text-[11px] text-gray-400">{timeAgo(n.createdAt)}</span>
                          {n._id && (
                            <button
                              onClick={() => onMarkAsRead(n._id!)}
                              className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800"
                            >
                              Mark read
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
