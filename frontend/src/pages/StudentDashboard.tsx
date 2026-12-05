import { useState, useEffect } from 'react';
import { PlusCircle, Search, X } from 'lucide-react';

import ComplaintSubmissionModal from '../components/ComplaintSubmissionModal';
import DashboardHeader from '../components/DashboardHeader';
import NotificationBell from '../components/NotificationBell';
import ComplaintSection from '../components/ComplaintSection';
import ComplaintStatsSection from '../components/ComplaintStatsSection';

import { sortComplaints } from '../utils/complaintUtils';
import type { SortType, StatusFilterType } from '../utils/complaintUtils';
import { logoutUser } from '../utils/authUtils';
import { voteComplaint } from '../utils/voteUtils';
import { filterStudentComplaints } from '../utils/studentComplaintUtils';

import { useDashboardData } from '../hooks/useDashboardData';
import { useNotifications } from '../hooks/useNotifications';
import { useStudentComplaints } from '../hooks/useStudentComplaints';

const DOMAIN_OPTIONS = [
  'all',
  'Maintenance',
  'Cleanliness',
  'Food',
  'Internet',
  'Security',
] as const;

type DomainFilterType = typeof DOMAIN_OPTIONS[number];

const controlClass =
  'h-11 px-4 border border-gray-200 rounded-xl bg-white text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent';

const StudentDashboard = () => {
  const { currentUser } = useDashboardData({
    requiredRole: 'student',
    loadComplaints: false,
  });

  const {
    complaints: allComplaints,
    setComplaints: setAllComplaints,
    ownComplaints: myAllComplaints,
    myIds,
    loading,
    error,
    reload,
    addOwnComplaint,
  } = useStudentComplaints(!!currentUser);

  const { notifications, refresh, handleMarkAsRead, handleMarkAllAsRead } = useNotifications();

  useEffect(() => {
    if (currentUser) refresh();
  }, [currentUser]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [sortType, setSortType] = useState<SortType>('votes');
  const [statusFilter, setStatusFilter] = useState<StatusFilterType>('all');
  const [domainFilter, setDomainFilter] = useState<DomainFilterType>('all');
  const [search, setSearch] = useState('');

  // After a successful submit: show the new complaint right away (optimistic),
  // then refetch complaints AND notifications so every widget agrees.
  const handleComplaintSubmitted = (created: any) => {
    addOwnComplaint(created);
    reload();
    refresh();
  };

  const handleVote = async (id: string) => {
    if (!currentUser?._id) return;

    const success = await voteComplaint({
      complaintId: id,
      userId: currentUser._id,
      complaints: allComplaints,
      setComplaints: setAllComplaints,
    });

    if (!success) alert('Voting failed. Please try again.');
  };

  const { ownComplaints, communityComplaints } = filterStudentComplaints({
    complaints: allComplaints,
    myIds,
    statusFilter,
    domainFilter,
    search,
  });

  const sortedOwnComplaints = sortComplaints(ownComplaints, sortType);
  const sortedOtherComplaints = sortComplaints(communityComplaints, sortType);

  const emptyOwnSubtitle = search || statusFilter !== 'all' || domainFilter !== 'all'
    ? 'Try a different search or clear the filters'
    : 'Submit your first complaint to get started';

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardHeader
        title="Student Dashboard"
        subtitle="Track and manage your complaints"
        user={currentUser as any}
        onLogout={logoutUser}
        actions={
          <NotificationBell
            notifications={notifications}
            onMarkAsRead={handleMarkAsRead}
            onMarkAllAsRead={handleMarkAllAsRead}
          />
        }
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* title row */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Your overview</h2>
            <p className="text-sm text-gray-500">Status of the complaints you have submitted</p>
          </div>
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-500 to-violet-600 text-white px-5 py-2.5 rounded-xl hover:from-indigo-600 hover:to-violet-700 transition-all duration-200 shadow-md shadow-indigo-500/25 hover:shadow-lg font-semibold focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-200"
          >
            <PlusCircle className="w-4 h-4" />
            Submit Complaint
          </button>
        </div>

        {/* stats: the student's own complaints */}
        <ComplaintStatsSection complaints={myAllComplaints} totalLabel="My Complaints" />

        {/* toolbar: search + filters */}
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search complaints, e.g. Wi-Fi, fan, water"
              aria-label="Search complaints"
              className={`${controlClass} w-full pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden`}
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 lg:flex">
            <select
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value as DomainFilterType)}
              aria-label="Filter by domain"
              className={controlClass}
            >
              <option value="all">All Domains</option>
              {DOMAIN_OPTIONS.filter((d) => d !== 'all').map((domain) => (
                <option key={domain} value={domain}>{domain}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilterType)}
              aria-label="Filter by status"
              className={controlClass}
            >
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="in-progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="rejected">Rejected</option>
            </select>

            <select
              value={sortType}
              onChange={(e) => setSortType(e.target.value as SortType)}
              aria-label="Sort complaints"
              className={controlClass}
            >
              <option value="votes">Highest Votes</option>
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="flex items-center justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <span>{error}</span>
            <button onClick={reload} className="font-semibold underline">
              Retry
            </button>
          </div>
        )}

        <ComplaintSection
          title="Your Complaints"
          count={sortedOwnComplaints.length}
          complaints={sortedOwnComplaints}
          currentUserId={currentUser?._id}
          onVote={handleVote}
          badgeColor="bg-indigo-50 text-indigo-700"
          emptyEmoji="📝"
          emptyTitle={loading ? 'Loading your complaints...' : 'No complaints found'}
          emptySubtitle={loading ? '' : emptyOwnSubtitle}
        />

        <ComplaintSection
          title="Community Complaints"
          count={sortedOtherComplaints.length}
          complaints={sortedOtherComplaints}
          currentUserId={currentUser?._id}
          onVote={handleVote}
          badgeColor="bg-gray-100 text-gray-700"
          emptyEmoji="📭"
          emptyTitle={loading ? 'Loading...' : 'No community complaints'}
          emptySubtitle={loading ? '' : search ? 'Nothing matches your search' : 'Check back later'}
        />
      </main>

      <ComplaintSubmissionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmitted={handleComplaintSubmitted}
      />
    </div>
  );
};

export default StudentDashboard;
