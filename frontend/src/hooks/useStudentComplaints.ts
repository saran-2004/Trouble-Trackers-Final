import { useCallback, useEffect, useMemo, useState } from 'react';
import complaintService from '../services/complaintService';

// Loads everything the student dashboard needs in one place:
// - "mine": GET /complaints/mine. The server picks the owner from the JWT,
//   so we never guess ownership by comparing ids in the browser.
// - "all":  GET /complaints, used for the Community section.
//
// Both lists are merged into ONE array (deduplicated by _id) so votes and
// optimistic updates only ever touch a single piece of state. `myIds` tells
// us which of those complaints belong to the student.
export function useStudentComplaints(enabled: boolean) {
  const [complaints, setComplaints] = useState<any[]>([]);
  const [myIds, setMyIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setError(null);
    try {
      const [mine, all] = await Promise.all([
        complaintService.getMine(),
        complaintService.getAll(100), // enough history for the analytics charts
      ]);

      const byId = new Map<string, any>();
      [...mine, ...all].forEach((c) => byId.set(String(c._id), c));

      setComplaints(Array.from(byId.values()));
      setMyIds(new Set(mine.map((c) => String(c._id))));
    } catch (err: any) {
      console.error('Failed to load complaints:', err);
      // Show a real error instead of a misleading "No complaints found"
      setError(
        err?.response?.data?.message ||
          'Could not load complaints. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled) reload();
  }, [enabled, reload]);

  // Optimistic update: show a just-submitted complaint straight away,
  // before the refetch comes back.
  const addOwnComplaint = useCallback((complaint: any) => {
    if (!complaint?._id) return;
    const id = String(complaint._id);
    setComplaints((prev) => [complaint, ...prev.filter((c) => String(c._id) !== id)]);
    setMyIds((prev) => new Set(prev).add(id));
  }, []);

  const ownComplaints = useMemo(
    () => complaints.filter((c) => myIds.has(String(c._id))),
    [complaints, myIds]
  );

  return {
    complaints,
    setComplaints,
    ownComplaints,
    myIds,
    loading,
    error,
    reload,
    addOwnComplaint,
  };
}
