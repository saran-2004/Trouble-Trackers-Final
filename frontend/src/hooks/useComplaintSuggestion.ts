import { useEffect, useState } from 'react';
import { suggestCategory, type ComplaintSuggestion } from '../services/complaintService';

const MIN_CHARS = 10;
const DEBOUNCE_MS = 700;

// Asks the server for an AI suggestion once the student pauses typing.
// - waits DEBOUNCE_MS after the last key press (one request per pause, not per key)
// - cancels the previous request if the text changes again (AbortController)
// - errors (rate limit, offline) just hide the suggestion: the form still works
export function useComplaintSuggestion(title: string, description: string, enabled = true) {
  const [suggestion, setSuggestion] = useState<ComplaintSuggestion | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const t = title.trim();
    const d = description.trim();
    if (!enabled || (t + d).length < MIN_CHARS) {
      setSuggestion(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const result = await suggestCategory(t, d, controller.signal);
        setSuggestion(result);
      } catch {
        if (!controller.signal.aborted) setSuggestion(null);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [title, description, enabled]);

  return { suggestion, loading };
}
