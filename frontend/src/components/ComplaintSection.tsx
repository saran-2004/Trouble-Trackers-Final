// src/components/ComplaintSection.tsx

import React from 'react';
import { Inbox } from 'lucide-react';

import ComplaintCard from './ComplaintCard';

interface ComplaintSectionProps {
  title: string;

  count: number;

  complaints: any[];

  currentUserId?: string;

  onVote?: (
    id: string
  ) => void;

  emptyTitle?: string;

  emptySubtitle?: string;

  emptyEmoji?: string;

  badgeColor?: string;
}

const ComplaintSection: React.FC<
  ComplaintSectionProps
> = ({
  title,
  count,
  complaints,
  currentUserId = '',
  onVote,
  emptyTitle = 'No complaints found',
  emptySubtitle = 'Try adjusting filters',
  
  badgeColor = 'bg-blue-100 text-blue-700',
}) => {
  return (
    <div>
      {/* section header */}

      <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
        <span>
          {title}
        </span>

        <span
          className={`text-sm font-semibold px-3 py-1 rounded-full ${badgeColor}`}
        >
          {count}
        </span>
      </h2>

      {/* content */}

      <div className="space-y-4">
        {complaints.length ===
        0 ? (
          <div className="bg-white rounded-2xl p-10 text-center shadow-sm border border-gray-100">
            <span className="mx-auto mb-4 w-12 h-12 rounded-full bg-indigo-50 text-indigo-500 flex items-center justify-center">
              <Inbox className="w-5 h-5" />
            </span>

            <p className="text-gray-700 font-medium mb-1">
              {emptyTitle}
            </p>

            <p className="text-gray-400 text-sm">
              {
                emptySubtitle
              }
            </p>
          </div>
        ) : (
          complaints.map(
            (
              complaint
            ) => (
              <ComplaintCard
                key={
                  complaint._id
                }
                complaint={
                  complaint
                }
                currentUserId={
                  currentUserId
                }
                onVote={
                  onVote
                }
              />
            )
          )
        )}
      </div>
    </div>
  );
};

export default ComplaintSection;