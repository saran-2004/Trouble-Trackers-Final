// submittedBy comes back populated from the API ({ _id, name, email }),
// but may be a plain id string for freshly created complaints. Handle both.
const getSubmitterId = (submittedBy: any): string | undefined => {
  if (!submittedBy) return undefined;
  if (typeof submittedBy === 'string') return submittedBy;
  return submittedBy._id ? String(submittedBy._id) : undefined;
};

export const filterStudentComplaints = ({
  complaints,
  statusFilter,
  domainFilter,
  currentUserId,
}: any) => {
  const list: any[] = Array.isArray(complaints) ? complaints : [];

  const filtered = list.filter(
    (c: any) =>
      (statusFilter === 'all' || c.status === statusFilter) &&
      (domainFilter === 'all' || c.domain === domainFilter)
  );

  const isOwn = (c: any) =>
    !!currentUserId && getSubmitterId(c.submittedBy) === String(currentUserId);

  return {
    ownComplaints: filtered.filter(isOwn),
    communityComplaints: filtered.filter((c: any) => !isOwn(c)),
  };
};
