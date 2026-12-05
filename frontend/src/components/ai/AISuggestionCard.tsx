import { Check, Loader2, Sparkles, Wand2 } from 'lucide-react';
import type { ComplaintSuggestion } from '../../services/complaintService';
import { getDomainStyle } from '../student/domainStyles';
import { getPriorityMeta } from './priorityStyles';

interface AISuggestionCardProps {
  suggestion: ComplaintSuggestion | null;
  loading: boolean;
  selectedDomain: string;
  // true when the form filled the domain from this suggestion (student did not pick yet)
  autoApplied: boolean;
  onApply: (domain: string) => void;
}

// Live "AI suggestion" box on the complaint form. The student can accept the
// suggested domain with one click or simply pick another one in the dropdown.
export default function AISuggestionCard({ suggestion, loading, selectedDomain, autoApplied, onApply }: AISuggestionCardProps) {
  if (!suggestion && !loading) {
    return (
      <p className="flex items-center gap-2 text-xs text-gray-500">
        <Sparkles className="w-3.5 h-3.5 text-violet-500" />
        Describe the problem and AI will suggest the category and priority.
      </p>
    );
  }

  if (!suggestion) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-violet-100 bg-violet-50/60 px-4 py-3 text-sm text-violet-700" role="status">
        <Loader2 className="w-4 h-4 animate-spin" /> Analysing your complaint...
      </div>
    );
  }

  const domain = getDomainStyle(suggestion.domain);
  const DomainIcon = domain.icon;
  const priority = getPriorityMeta(suggestion.priority);
  const PriorityIcon = priority.icon;
  const unsure = suggestion.confidence < 0.4;
  const matches = selectedDomain === suggestion.domain;

  return (
    <section
      aria-label="AI suggestion"
      data-testid="ai-suggestion"
      className="relative overflow-hidden rounded-xl border border-violet-200 bg-gradient-to-br from-indigo-50 via-violet-50 to-fuchsia-50 p-4"
    >
      <div className="flex items-center justify-between gap-3 mb-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-violet-700">
          <Wand2 className="w-3.5 h-3.5" />
          {suggestion.source === 'ai' ? 'AI suggestion' : 'Smart suggestion'}
          {loading && <Loader2 className="w-3 h-3 animate-spin text-violet-400" />}
        </span>
        <span className="text-[11px] text-violet-500">{Math.round(suggestion.confidence * 100)}% sure</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${domain.chip}`}>
          <DomainIcon className="w-3.5 h-3.5" /> {suggestion.domain}
        </span>
        <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ring-1 ${priority.chip}`}>
          <PriorityIcon className="w-3.5 h-3.5" /> {priority.label} priority
        </span>
        {suggestion.tags.map((tag) => (
          <span key={tag} className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white/80 text-gray-600 ring-1 ring-gray-200">
            #{tag}
          </span>
        ))}
      </div>

      {suggestion.summary && <p className="mt-3 text-sm text-gray-700 leading-relaxed">“{suggestion.summary}”</p>}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-gray-500">
          {unsure
            ? 'Not very sure about this one. Please check the category below.'
            : matches && autoApplied
              ? 'Category filled in for you. Change it below if it is wrong.'
              : matches
                ? 'Matches the category you picked.'
                : `You picked ${selectedDomain || 'no category'}. Keep it, or use the suggestion.`}
        </p>
        {matches ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
            <Check className="w-3.5 h-3.5" /> Applied
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onApply(suggestion.domain)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-indigo-500 to-violet-600 shadow-sm hover:from-indigo-600 hover:to-violet-700 transition"
          >
            <Sparkles className="w-3.5 h-3.5" /> Use {suggestion.domain}
          </button>
        )}
      </div>
    </section>
  );
}
