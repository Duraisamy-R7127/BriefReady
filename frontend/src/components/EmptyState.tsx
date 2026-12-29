import React from 'react';
import { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon: Icon, title, description, action }) => {
  return (
    <div className="br-card p-10 text-center flex flex-col items-center justify-center max-w-lg mx-auto">
      <div className="w-12 h-12 rounded-xl bg-softLime/60 flex items-center justify-center text-emeraldAccent mb-4 dark:bg-emeraldAccent/20">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-lg font-semibold mb-1.5">{title}</h3>
      <p className="text-sm text-mutedOlive dark:text-[#A5AA9E] mb-5">{description}</p>
      {action}
    </div>
  );
};
