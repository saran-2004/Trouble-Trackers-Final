import React from 'react';
import { CheckCircle2, Clock, Loader, ListChecks, XCircle } from 'lucide-react';
import StatsGrid from './StatsGrid';

interface ComplaintStatsSectionProps {
  complaints: any[];
  totalLabel?: string;
}

// Counts complaints per status. The same five cards (and colours) are used on
// every dashboard so the status colour language is consistent app-wide.
const ComplaintStatsSection: React.FC<ComplaintStatsSectionProps> = ({
  complaints,
  totalLabel = 'Total',
}) => {
  const list = Array.isArray(complaints) ? complaints : [];
  const count = (status: string) => list.filter((c) => c.status === status).length;

  return (
    <StatsGrid
      stats={[
        { label: totalLabel, value: list.length, tone: 'indigo', icon: ListChecks },
        { label: 'Pending', value: count('pending'), tone: 'amber', icon: Clock },
        { label: 'In Progress', value: count('in-progress'), tone: 'blue', icon: Loader },
        { label: 'Resolved', value: count('resolved'), tone: 'emerald', icon: CheckCircle2 },
        { label: 'Rejected', value: count('rejected'), tone: 'rose', icon: XCircle },
      ]}
    />
  );
};

export default ComplaintStatsSection;
