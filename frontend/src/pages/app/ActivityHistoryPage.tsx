import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { History, Search, Clock, FolderKanban } from 'lucide-react';
import { api } from '../../services/api';
import { Project } from '../../types';
import { EmptyState } from '../../components/EmptyState';

export const ActivityHistoryPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [projectId, setProjectId] = useState('all');
  const [entityType, setEntityType] = useState('all');

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ['projects'],
    queryFn: async () => (await api.get('/projects')).data,
  });

  const { data: logs = [], isLoading, isError } = useQuery({
    queryKey: ['workspace-activity', search, projectId, entityType],
    queryFn: async () =>
      (
        await api.get('/workspace/activity', {
          params: {
            search: search || undefined,
            project_id: projectId,
            entity_type: entityType,
          },
        })
      ).data,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold">Activity History</h1>
        <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">
          Chronological audit trail of project creation, requirement updates, AI analysis, briefs, approvals, tasks, and scope changes.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-mutedOlive absolute left-3.5 top-3" />
          <input
            type="text"
            className="br-input pl-10"
            placeholder="Search activity..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="br-input" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          <option value="all">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
        <select className="br-input" value={entityType} onChange={(e) => setEntityType(e.target.value)}>
          <option value="all">All Event Types</option>
          <option value="project">Project</option>
          <option value="project_request">AI Analysis / Request</option>
          <option value="requirement">Requirement</option>
          <option value="project_brief">Project Brief</option>
          <option value="approval">Client Approval</option>
          <option value="task">Task</option>
          <option value="scope_change">Scope Change</option>
          <option value="team">Team</option>
        </select>
      </div>

      {isLoading ? (
        <div className="br-card h-48 animate-pulse" />
      ) : isError ? (
        <div className="br-card p-6 text-sm text-mutedOrange">
          Unable to load activity history. Please try again.
        </div>
      ) : logs.length === 0 ? (
        <EmptyState
          icon={History}
          title="No activity recorded yet"
          description="Actions such as creating a project, analyzing requirements, generating briefs, and updating tasks will appear here."
        />
      ) : (
        <div className="br-card p-6">
          <div className="relative pl-6 border-l-2 border-warmBorder dark:border-[#3A4238] space-y-6">
            {logs.map((item: any) => {
              const dt = new Date(item.created_at);
              return (
                <div key={item.id} className="relative">
                  <span className="w-3 h-3 rounded-full bg-emeraldAccent absolute -left-[31px] top-1.5 ring-4 ring-white dark:ring-darkSurface" />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-softLime/70 text-charcoal text-[11px] font-semibold uppercase">
                          {item.entity_type.replace('_', ' ')}
                        </span>
                        {item.project_id && (
                          <Link
                            to={`/app/projects/${item.project_id}/request`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-emeraldAccent hover:underline"
                          >
                            <FolderKanban className="w-3.5 h-3.5" /> {item.project_title}
                          </Link>
                        )}
                      </div>
                      <p className="text-sm font-semibold">{item.action}</p>
                    </div>
                    <div className="text-xs text-mutedOlive flex items-center gap-1.5 shrink-0">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{dt.toLocaleDateString()} • {dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
