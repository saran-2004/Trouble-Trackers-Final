import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Circle, Clock, ThumbsUp, UserRound, XCircle } from 'lucide-react';
import { getDomainStyle, initials, STATUS_META, timeAgo } from './domainStyles';
import AIInsightStrip from '../ai/AIInsightStrip';

interface StudentComplaintCardProps {
  complaint: any;
  currentUserId?: string;
  isOwn: boolean;
  onVote?: (id: string) => void;
  index?: number;
  // Admin dashboards pass their controls (status select, assign) here.
  adminControls?: ReactNode;
}

const STEPS = ['pending', 'in-progress', 'resolved'] as const;

// Small 3-step tracker: Submitted -> In progress -> Resolved
function StatusTimeline({ status }: { status: string }) {
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600">
        <XCircle className="w-4 h-4" /> Rejected by admin
      </span>
    );
  }
  const current = Math.max(0, STEPS.indexOf(status as any));
  const labels = ['Submitted', 'In progress', 'Resolved'];
  return (
    <ol className="flex items-center gap-1.5" aria-label={`Status: ${status}`}>
      {labels.map((label, i) => {
        const done = i <= current;
        return (
          <li key={label} className="flex items-center gap-1.5">
            {done ? (
              <CheckCircle2 className={`w-4 h-4 ${i === current ? 'text-indigo-600' : 'text-indigo-400'}`} />
            ) : (
              <Circle className="w-4 h-4 text-gray-300" />
            )}
            <span className={`text-xs ${done ? 'text-gray-800 font-medium' : 'text-gray-400'}`}>{label}</span>
            {i < labels.length - 1 && (
              <span className={`w-5 h-0.5 rounded-full ${i < current ? 'bg-indigo-400' : 'bg-gray-200'}`} />
            )}
          </li>
        );
      })}
    </ol>
  );
}

export default function StudentComplaintCard({
  complaint,
  currentUserId,
  isOwn,
  onVote,
  index = 0,
  adminControls,
}: StudentComplaintCardProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const domain = getDomainStyle(complaint.domain);
  const DomainIcon = domain.icon;
  const status = STATUS_META[complaint.status] ?? STATUS_META.pending;

  const votedBy: string[] = (complaint.votedBy || []).map(String);
  const votes = complaint.votes ?? votedBy.length;
  const hasVoted = !!currentUserId && votedBy.includes(String(currentUserId));
  const othersVoted = hasVoted ? votes - 1 : votes;

  const images: { url: string }[] = (complaint.images || [])
    .map((img: any) => (typeof img === 'string' ? { url: img } : img))
    .filter((img: any) => img?.url);

  const submitter = typeof complaint.submittedBy === 'object' ? complaint.submittedBy?.name : undefined;
  const staff = typeof complaint.assignedTo === 'object' ? complaint.assignedTo?.name : undefined;

  const voteText =
    votes === 0
      ? 'Be the first to upvote'
      : hasVoted
        ? othersVoted > 0
          ? `You and ${othersVoted} other${othersVoted === 1 ? '' : 's'} upvoted`
          : 'You upvoted this'
        : `${votes} student${votes === 1 ? '' : 's'} upvoted`;

  return (
    <article
      className="group relative bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-xl hover:shadow-indigo-500/10 hover:-translate-y-0.5 transition-all duration-300 overflow-hidden animate-fade-up"
      style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
    >
      {/* domain-coloured accent */}
      <span className={`absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b ${domain.accent}`} />

      <div className="p-5 sm:p-6 pl-6 sm:pl-7">
        <div className="flex items-start gap-4">
          <span className={`w-11 h-11 rounded-xl ring-4 flex items-center justify-center flex-shrink-0 ${domain.badge}`}>
            <DomainIcon className="w-5 h-5" />
          </span>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${domain.chip}`}>{complaint.domain}</span>
              {isOwn && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">Yours</span>
              )}
              <span className="text-xs text-gray-400 flex items-center gap-1">
                <Clock className="w-3 h-3" /> {timeAgo(complaint.createdAt)}
              </span>
            </div>
            <h3 className="text-lg font-bold text-gray-900 leading-snug break-words">{complaint.title}</h3>
            <p className="text-sm text-gray-600 mt-1.5 leading-relaxed line-clamp-2 break-words">{complaint.description}</p>
          </div>

          <span className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full ring-1 flex-shrink-0 ${status.chip}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
            {status.label}
          </span>
        </div>

        {images.length > 0 && (
          <div className="flex gap-2 mt-4 ml-[3.75rem]">
            {images.slice(0, 4).map((img, i) => (
              <button
                key={img.url}
                onClick={() => setPreview(img.url)}
                className="relative w-20 h-16 rounded-lg overflow-hidden ring-1 ring-gray-200 hover:ring-indigo-300 transition"
                aria-label={`Open photo ${i + 1}`}
              >
                <img src={img.url} alt="" loading="lazy" className="w-full h-full object-cover" />
                {i === 3 && images.length > 4 && (
                  <span className="absolute inset-0 bg-black/50 text-white text-sm font-semibold flex items-center justify-center">
                    +{images.length - 4}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        {/* AI priority, summary and duplicate flag: staff only */}
        {adminControls && <AIInsightStrip complaint={complaint} />}

        <div className="mt-4 sm:ml-[3.75rem] flex flex-wrap items-center gap-x-6 gap-y-3">
          <StatusTimeline status={complaint.status} />
          <span className={`sm:hidden inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ring-1 ${status.chip}`}>
            {status.label}
          </span>
        </div>
      </div>

      {/* footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 pl-6 sm:pl-7 py-3.5 bg-gray-50/70 border-t border-gray-100">
        <div className="flex items-center gap-4 text-xs text-gray-500">
          {staff ? (
            <span className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white text-[10px] font-bold flex items-center justify-center">
                {initials(staff)}
              </span>
              <span>
                Handled by <span className="font-semibold text-gray-800">{staff}</span>
              </span>
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-full bg-gray-200 text-gray-500 flex items-center justify-center">
                <UserRound className="w-3.5 h-3.5" />
              </span>
              Waiting for staff
            </span>
          )}
          {!isOwn && submitter && <span className="hidden md:inline">Reported by <span className="font-medium text-gray-700">{submitter}</span></span>}
        </div>

        {adminControls ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1.5 rounded-lg" title="Student upvotes">
              <ThumbsUp className="w-3.5 h-3.5" /> {votes} upvote{votes === 1 ? '' : 's'}
            </span>
            {adminControls}
          </div>
        ) : (
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-500">{voteText}</span>
          <button
            onClick={() => complaint._id && onVote?.(complaint._id)}
            aria-pressed={hasVoted}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-all duration-200 active:scale-95 ${
              hasVoted
                ? 'bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/30'
                : 'bg-white text-gray-700 ring-1 ring-gray-200 hover:ring-indigo-300 hover:text-indigo-700'
            }`}
          >
            <ThumbsUp className={`w-4 h-4 ${hasVoted ? 'fill-white/30' : ''}`} />
            {votes}
          </button>
        </div>
        )}
      </div>

      {/* photo preview */}
      {/* portal: the card itself is transformed (hover lift), which would trap a fixed overlay */}
      {preview && createPortal(
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={() => setPreview(null)}
          role="dialog"
          aria-label="Photo preview"
        >
          <img src={preview} alt="Complaint photo" className="max-h-[85vh] max-w-full rounded-xl shadow-2xl" />
        </div>,
        document.body
      )}
    </article>
  );
}
