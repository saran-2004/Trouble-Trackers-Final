import { UserPlus } from 'lucide-react';

interface AdminComplaintControlsProps {
  complaint: any;
  onStatusChange: (id: string, status: string) => void;
  onAssign: () => void;
}

// Status dropdown + assign button shown in the footer of each complaint card
// on the admin and super admin dashboards.
export default function AdminComplaintControls({ complaint, onStatusChange, onAssign }: AdminComplaintControlsProps) {
  const isClosed = complaint.status === 'resolved' || complaint.status === 'rejected';
  const isAssigned = !!complaint.assignedTo;

  return (
    <>
      <select
        value={complaint.status}
        onChange={(e) => complaint._id && onStatusChange(complaint._id, e.target.value)}
        aria-label="Change status"
        className="h-9 text-sm border border-gray-200 rounded-lg px-3 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        <option value="pending">Pending</option>
        <option value="in-progress">In Progress</option>
        <option value="resolved">Resolved</option>
        <option value="rejected">Rejected</option>
      </select>

      {!isClosed && (
        <button
          onClick={onAssign}
          className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 shadow-md shadow-indigo-500/25 transition-all active:scale-95"
        >
          <UserPlus className="w-4 h-4" />
          {isAssigned ? 'Reassign' : 'Assign'}
        </button>
      )}
    </>
  );
}
