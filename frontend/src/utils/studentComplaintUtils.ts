// Splits the student's complaint list into "own" and "community" and applies
// the dashboard filters. Ownership comes from `myIds`, the ids returned by
// GET /complaints/mine (decided by the server from the JWT), so there is no
// fragile string-vs-ObjectId or populated-vs-plain-id comparison here.
interface FilterOptions {
  complaints: any[];
  myIds: Set<string>;
  statusFilter: string;
  domainFilter: string;
  search?: string;
}

export const filterStudentComplaints = ({
  complaints,
  myIds,
  statusFilter,
  domainFilter,
  search = '',
}: FilterOptions) => {
  const list: any[] = Array.isArray(complaints) ? complaints : [];
  const query = search.trim().toLowerCase();

  const filtered = list.filter(
    (c: any) =>
      (statusFilter === 'all' || c.status === statusFilter) &&
      (domainFilter === 'all' || c.domain === domainFilter) &&
      (!query ||
        `${c.title ?? ''} ${c.description ?? ''} ${c.domain ?? ''}`
          .toLowerCase()
          .includes(query))
  );

  const isOwn = (c: any) => myIds.has(String(c._id));

  return {
    ownComplaints: filtered.filter(isOwn),
    communityComplaints: filtered.filter((c: any) => !isOwn(c)),
  };
};
