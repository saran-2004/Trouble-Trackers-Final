import { Copy, Sparkles } from 'lucide-react';
import { getPriorityMeta } from './priorityStyles';

// What the AI said about a complaint, shown to admins on each card:
// priority, a one-line summary, tags, whether the student picked a different
// category than the AI, and a possible duplicate of another open complaint.
export default function AIInsightStrip({ complaint }: { complaint: any }) {
  const ai = complaint.ai;
  const dup = complaint.possibleDuplicateOf;
  if (!ai && !dup) return null;

  const priority = getPriorityMeta(complaint.priority || ai?.priority);
  const PriorityIcon = priority.icon;
  const overridden = ai?.domain && ai.domain !== complaint.domain;
  const dupTitle = dup && typeof dup === 'object' ? dup.title : null;

  return (
    <div className="mt-4 sm:ml-[3.75rem] rounded-xl bg-gradient-to-r from-indigo-50/80 via-violet-50/60 to-transparent ring-1 ring-violet-100 px-3.5 py-2.5" data-testid="ai-insight">
      <div className="flex flex-wrap items-center gap-2">
        {ai && (
          <>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-violet-700" title={ai.source === 'ai' ? `Classified by ${ai.model || 'AI'}` : 'Classified by keyword rules (AI was unavailable)'}>
              <Sparkles className="w-3.5 h-3.5" /> {ai.source === 'ai' ? 'AI' : 'Auto'}
            </span>
            <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ring-1 ${priority.chip}`}>
              <PriorityIcon className="w-3 h-3" /> {priority.label}
            </span>
            {(ai.tags || []).map((tag: string) => (
              <span key={tag} className="text-[11px] px-1.5 py-0.5 rounded-full bg-white text-gray-600 ring-1 ring-gray-200">
                #{tag}
              </span>
            ))}
            {overridden && (
              <span className="text-[11px] text-gray-500">
                Student chose {complaint.domain}, AI suggested <span className="font-semibold text-gray-700">{ai.domain}</span>
              </span>
            )}
          </>
        )}
        {dup && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 ring-1 ring-amber-200" title="Another open complaint looks like the same problem">
            <Copy className="w-3 h-3" /> Possible duplicate{dupTitle ? ` of “${dupTitle}”` : ''}
          </span>
        )}
      </div>
      {ai?.summary && <p className="mt-1.5 text-xs text-gray-600 leading-relaxed">{ai.summary}</p>}
    </div>
  );
}
