import React, { useState, useEffect } from 'react';
import { FileText, Inbox, Megaphone, Search, Users } from 'lucide-react';

import NotificationBell from '../components/NotificationBell';
import WelcomeBanner from '../components/student/WelcomeBanner';
import AnalyticsPanel from '../components/student/AnalyticsPanel';
import StudentComplaintCard from '../components/student/StudentComplaintCard';
import AdminComplaintControls from '../components/admin/AdminComplaintControls';
import DashboardHeader from '../components/DashboardHeader';
import ComplaintStatsSection from '../components/ComplaintStatsSection';
import SystemNotificationModal from '../components/SystemNotificationModal';
import AssignAdmin from '../components/AssignAdmin';
import ViewUserManagementModel from '../components/ViewUserManagementModel';

import complaintService from '../services/complaintService';

import type { StatusFilterType, SortType } from '../utils/complaintUtils';
import { logoutUser } from '../utils/authUtils';
import { filterUsers } from '../utils/userUtils';

import { useDashboardData } from '../hooks/useDashboardData';
import { useNotifications } from '../hooks/useNotifications';
import { useAssignModal } from '../hooks/useAssignModal';
import { useComplaintFilters } from '../hooks/useComplaintFilters';

const AdminDashboard: React.FC = () => {
  const {
    currentUser,
    complaints,
    setComplaints,
    users,
    usersLoading,
  } = useDashboardData({ requiredRole: 'admin', loadUsers: true });

  const {
    notifications,
    refresh,
    handleMarkAsRead,
    handleMarkAllAsRead,
  } = useNotifications();

  const {
    searchTerm,
    setSearchTerm,
    statusFilter,
    setStatusFilter,
    sortType,
    setSortType,
    sortedComplaints,
  } = useComplaintFilters(complaints, currentUser);

  const { isOpen, complaintToAssign, assignedAdminId, open, close, handleAssign } = useAssignModal({
    assignFn: complaintService.assign,
    onAssignSuccess: (updated) =>
      setComplaints((prev) => prev.map((c) => (c._id === updated._id ? updated : c))),
  });

  useEffect(() => {
    if (currentUser) refresh();
  }, [currentUser]);

  const [activeTab, setActiveTab] = useState<'complaints' | 'users'>('complaints');
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [showNotificationModal, setShowNotificationModal] = useState(false);

  const handleStatusChange = async (id: string, status: string) => {
    try {
      const updated = await complaintService.updateStatus(id, status);
      setComplaints((prev) => prev.map((c) => (c._id === id ? updated : c)));
      await refresh();
    } catch {
      alert('Failed to update complaint status.');
    }
  };

  const filteredUsers = filterUsers(users, userSearchTerm);

  const open_ = sortedComplaints.filter((c) => c.status === 'pending' || c.status === 'in-progress');
  const unassigned = complaints.filter((c: any) => c.status === 'pending' && !c.assignedTo).length;
  const displayName = localStorage.getItem('userName') || '';
  const scope = currentUser?.category ? `the ${currentUser.category} category` : 'the hostel';

  const tabClass = (active: boolean) =>
    `flex-1 flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold rounded-xl transition-all ${
      active ? 'bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/25' : 'text-gray-500 hover:bg-gray-100'
    }`;

  const controlClass =
    'h-11 px-4 border border-gray-200 rounded-xl bg-white/90 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent';

  return (
    <div className="relative min-h-screen bg-slate-50 overflow-x-hidden">
      {/* soft background blobs */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 -left-32 w-[32rem] h-[32rem] rounded-full bg-indigo-200/40 blur-3xl" />
        <div className="absolute top-[28rem] -right-40 w-[30rem] h-[30rem] rounded-full bg-violet-200/40 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 w-[26rem] h-[26rem] rounded-full bg-sky-100/50 blur-3xl" />
      </div>

      <div className="relative">
        <DashboardHeader
          title="Admin Dashboard"
          subtitle="Manage complaints & users"
          user={currentUser ? { role: currentUser.role, category: currentUser.category ?? undefined } : null}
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
            badge="Admin"
            complaints={complaints}
            message={
              complaints.length === 0
                ? `No complaints yet in ${scope}. You will be notified when one comes in.`
                : `${open_.length} open complaint${open_.length === 1 ? '' : 's'} in ${scope}${
                    unassigned ? `, ${unassigned} still waiting for staff` : ''
                  }.`
            }
            actionLabel="Send Announcement"
            actionIcon={Megaphone}
            onSubmitClick={() => setShowNotificationModal(true)}
          />

          <ComplaintStatsSection complaints={complaints} />

          <AnalyticsPanel
            complaints={complaints}
            title="Complaint analytics"
            subtitle={`Live numbers for ${scope}`}
          />

          {/* tabs */}
          <div className="bg-white/90 backdrop-blur rounded-2xl border border-white shadow-md shadow-gray-200/60 p-2 flex gap-2">
            <button onClick={() => setActiveTab('complaints')} className={tabClass(activeTab === 'complaints')}>
              <FileText className="w-4 h-4" />
              Complaints
              <span className={`text-xs px-2 py-0.5 rounded-full ${activeTab === 'complaints' ? 'bg-white/20' : 'bg-gray-100'}`}>{sortedComplaints.length}</span>
            </button>
            <button onClick={() => setActiveTab('users')} className={tabClass(activeTab === 'users')}>
              <Users className="w-4 h-4" />
              Users
            </button>
          </div>

          {activeTab === 'complaints' && (
            <section className="space-y-5">
              {/* toolbar */}
              <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-white shadow-md shadow-gray-200/50 p-3 flex flex-col lg:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                  <input
                    type="search"
                    placeholder="Search complaints, e.g. Wi-Fi, fan, water"
                    aria-label="Search complaints"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className={`${controlClass} w-full pl-10`}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:flex">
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
                    <option value="priority">Most Urgent (AI)</option>
                  </select>
                </div>
              </div>

              {sortedComplaints.length > 0 ? (
                <div className="space-y-4">
                  {sortedComplaints.map((complaint, i) => (
                    <StudentComplaintCard
                      key={complaint._id}
                      complaint={complaint}
                      isOwn={false}
                      index={i}
                      adminControls={
                        <AdminComplaintControls
                          complaint={complaint}
                          onStatusChange={handleStatusChange}
                          onAssign={() => open(complaint)}
                        />
                      }
                    />
                  ))}
                </div>
              ) : (
                <div className="bg-white/80 backdrop-blur rounded-2xl border border-dashed border-gray-200 p-10 text-center">
                  <span className="mx-auto mb-4 w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center">
                    <Inbox className="w-6 h-6" />
                  </span>
                  <p className="text-gray-800 font-semibold">No complaints found</p>
                  <p className="text-sm text-gray-500 mt-1">Try a different search or status</p>
                </div>
              )}
            </section>
          )}

          {activeTab === 'users' && (
            <section className="bg-white/90 backdrop-blur rounded-2xl border border-white shadow-md shadow-gray-200/60 p-6">
              <div className="relative mb-4">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                <input
                  type="search"
                  placeholder="Search users..."
                  aria-label="Search users"
                  value={userSearchTerm}
                  onChange={(e) => setUserSearchTerm(e.target.value)}
                  className={`${controlClass} w-full pl-10`}
                />
              </div>

            <ViewUserManagementModel
              users={filteredUsers}
              complaints={complaints}
              loading={usersLoading}
              currentUserId={currentUser?._id}
            />
            </section>
          )}
        </main>
      </div>

      {/* notification modal */}
      <SystemNotificationModal
        isOpen={showNotificationModal}
        onClose={() => setShowNotificationModal(false)}
        onSend={refresh}
        users={users}
      />

      {/* assign admin */}
      <AssignAdmin
        isOpen={isOpen}
        onClose={close}
        onAssign={handleAssign}
        currentAssigned={assignedAdminId}
        complaintDomain={complaintToAssign?.domain || ''}
      />
    </div>
  );
};

export default AdminDashboard;