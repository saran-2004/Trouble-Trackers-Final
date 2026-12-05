import { useState, useEffect } from 'react';
import { Inbox, Search, Users, X, FileText } from 'lucide-react';

import ComplaintSubmissionModal from '../components/ComplaintSubmissionModal';
import DashboardHeader from '../components/DashboardHeader';
import NotificationBell from '../components/NotificationBell';
import StudentComplaintCard from '../components/student/StudentComplaintCard';
import WelcomeBanner from '../components/student/WelcomeBanner';
import AnalyticsPanel from '../components/student/AnalyticsPanel';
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
  'h-11 px-4 border border-gray-200 rounded-xl bg-white/90 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent';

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
  const [sortType, setSortType] = useState<SortType>('newest');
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

  const isFiltering = !!search || statusFilter !== 'all' || domainFilter !== 'all';

  // Greeting name: saved at login, or taken from the student's own complaints
  const displayName =
    localStorage.getItem('userName') ||
    myAllComplaints.find((c) => typeof c.submittedBy === 'object')?.submittedBy?.name ||
    '';

  const renderList = (
    list: any[],
    own: boolean,
    empty: { title: string; subtitle: string }
  ) =>
    list.length === 0 ? (
      <div className="bg-white/80 backdrop-blur rounded-2xl border border-dashed border-gray-200 p-10 text-center">
        <span className="mx-auto mb-4 w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center">
          <Inbox className="w-6 h-6" />
        </span>
        <p className="text-gray-800 font-semibold">{loading ? 'Loading...' : empty.title}</p>
        {!loading && <p className="text-sm text-gray-500 mt-1">{empty.subtitle}</p>}
      </div>
    ) : (
      <div className="space-y-4">
        {list.map((c, i) => (
          <StudentComplaintCard
            key={c._id}
            complaint={c}
            currentUserId={currentUser?._id}
            isOwn={own}
            onVote={handleVote}
            index={i}
          />
        ))}
      </div>
    );

  const SectionTitle = ({ icon: Icon, title, count }: { icon: typeof Inbox; title: string; count: number }) => (
    <div className="flex items-center gap-3 mb-4">
      <span className="w-9 h-9 rounded-xl bg-white shadow-sm ring-1 ring-gray-100 text-indigo-600 flex items-center justify-center">
        <Icon className="w-[18px] h-[18px]" />
      </span>
      <h2 className="text-lg font-bold text-gray-900">{title}</h2>
      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-600 text-white">{count}</span>
    </div>
  );

  return (
    <div className="relative min-h-screen bg-slate-50 overflow-x-hidden">
      {/* soft background blobs */}
      <div className="pointer-events-none absolute inset-0 -z-0">
        <div className="absolute -top-40 -left-32 w-[32rem] h-[32rem] rounded-full bg-indigo-200/40 blur-3xl" />
        <div className="absolute top-[28rem] -right-40 w-[30rem] h-[30rem] rounded-full bg-violet-200/40 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 w-[26rem] h-[26rem] rounded-full bg-sky-100/50 blur-3xl" />
      </div>

      <div className="relative">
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
          <WelcomeBanner
            name={displayName}
            complaints={myAllComplaints}
            onSubmitClick={() => setIsModalOpen(true)}
          />

          {/* stats: the student's own complaints */}
          <ComplaintStatsSection complaints={myAllComplaints} totalLabel="My Complaints" />

          {/* charts and KPIs across every complaint the student can see */}
          <AnalyticsPanel complaints={allComplaints} myIds={myIds} />

          {/* toolbar: search + filters */}
          <div className="lg:sticky lg:top-[84px] z-20 bg-white/80 backdrop-blur-md rounded-2xl border border-white shadow-md shadow-gray-200/50 p-3 flex flex-col lg:flex-row gap-3">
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 lg:flex">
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
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="votes">Highest Votes</option>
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

          <section>
            <SectionTitle icon={FileText} title="Your Complaints" count={sortedOwnComplaints.length} />
            {renderList(sortedOwnComplaints, true, {
              title: 'No complaints found',
              subtitle: isFiltering ? 'Try a different search or clear the filters' : 'Submit your first complaint to get started',
            })}
          </section>

          <section>
            <SectionTitle icon={Users} title="Community Complaints" count={sortedOtherComplaints.length} />
            {renderList(sortedOtherComplaints, false, {
              title: 'No community complaints',
              subtitle: isFiltering ? 'Nothing matches your search' : 'Check back later',
            })}
          </section>
        </main>
      </div>

      <ComplaintSubmissionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmitted={handleComplaintSubmitted}
      />
    </div>
  );
};

export default StudentDashboard;
