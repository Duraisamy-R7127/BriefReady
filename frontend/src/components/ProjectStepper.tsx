import React from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronRight } from 'lucide-react';
import { api } from '../services/api';
import { Project } from '../types';

const STAGES = [
  { key: 'intake', label: '1. Intake & AI', path: 'request', match: ['request', 'analysis', 'voice'] },
  { key: 'clarify', label: '2. Clarify', path: 'classification', match: ['classification', 'questions', 'similarity'] },
  { key: 'brief', label: '3. Brief & PDF', path: 'brief', match: ['brief', 'pdf'] },
  { key: 'approval', label: '4. Client Sign-Off', path: 'approvals', match: ['approvals'] },
  { key: 'build', label: '5. Plan & Build', path: 'workspace', match: ['planning', 'workspace', 'scope-changes', 'budget', 'meetings', 'learning-guide'] },
  { key: 'handover', label: '6. Handover', path: 'submission', match: ['submission'] },
];

export const ProjectStepper: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const location = useLocation();

  const { data: project } = useQuery<Project>({
    queryKey: ['project', projectId],
    queryFn: async () => (await api.get(`/projects/${projectId}`)).data,
    enabled: !!projectId,
  });

  if (!projectId || !project) return null;

  const currentSegment = location.pathname.split('/').pop() || '';
  const activeIndex = STAGES.findIndex((s) => s.match.includes(currentSegment));

  return (
    <div className="br-card p-4 mb-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 mb-3 border-b border-warmBorder dark:border-[#3A4238]">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-base font-bold">{project.title}</h2>
          <span className="px-2.5 py-0.5 rounded-full bg-softLime/80 text-charcoal text-[11px] font-semibold capitalize">
            {project.status.replace(/_/g, ' ')}
          </span>
          {project.client_name && (
            <span className="text-xs text-mutedOlive">Client: {project.client_name}</span>
          )}
        </div>
        <div className="flex items-center gap-2.5 text-xs">
          <span className="text-mutedOlive">Delivery Progress</span>
          <div className="w-28 h-2 rounded-full bg-ivory dark:bg-[#222721] overflow-hidden">
            <div
              className="h-full bg-emeraldAccent rounded-full transition-all duration-500"
              style={{ width: `${project.progress_percent}%` }}
            />
          </div>
          <span className="font-bold text-emeraldAccent">{project.progress_percent}%</span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {STAGES.map((stage, idx) => {
          const isCurrent = idx === activeIndex;
          const isPast = activeIndex > idx;
          return (
            <React.Fragment key={stage.key}>
              <Link
                to={`/app/projects/${projectId}/${stage.path}`}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  isCurrent
                    ? 'bg-emeraldAccent text-white shadow-sm'
                    : isPast
                    ? 'bg-softLime/60 text-charcoal hover:bg-softLime dark:bg-emeraldAccent/20 dark:text-softLime'
                    : 'bg-ivory text-mutedOlive hover:text-charcoal dark:bg-[#222721] dark:text-[#A5AA9E]'
                }`}
              >
                {isPast && <Check className="w-3 h-3 text-emeraldAccent dark:text-softLime" />}
                <span>{stage.label}</span>
              </Link>
              {idx < STAGES.length - 1 && (
                <ChevronRight className="w-3.5 h-3.5 text-mutedOlive/50 shrink-0" />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
