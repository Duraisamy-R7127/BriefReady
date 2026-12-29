import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  FolderKanban,
  Activity,
  Inbox,
  CheckCircle2,
  Clock,
  AlertTriangle,
  PlusCircle,
  Compass,
  Kanban,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

export const DeveloperDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['developer-dashboard'],
    queryFn: async () => (await api.get('/developer/dashboard')).data,
  });

  if (isLoading) return <div className="br-card h-64 animate-pulse" />;
  if (isError || !data) {
    return (
      <div className="br-card p-6 text-sm text-mutedOrange">
        Failed to load Developer Dashboard. Please refresh or check backend connection.
      </div>
    );
  }

  const stats = [
    { label: 'Total Projects', value: data.total_projects, icon: FolderKanban, color: 'text-emeraldAccent' },
    { label: 'Active Projects', value: data.active_projects, icon: Activity, color: 'text-emeraldAccent' },
    { label: 'Pending Requests', value: data.pending_requests, icon: Inbox, color: 'text-mutedOrange' },
    { label: 'Completed', value: data.completed_projects, icon: CheckCircle2, color: 'text-emeraldAccent' },
    { label: 'Pending Approvals', value: data.pending_approvals, icon: Clock, color: 'text-mutedOrange' },
    { label: 'Overdue Tasks', value: data.overdue_tasks, icon: AlertTriangle, color: 'text-mutedOrange' },
  ];

  const taskChart = [
    { name: 'To Do', count: data.task_overview?.todo || 0 },
    { name: 'In Progress', count: data.task_overview?.in_progress || 0 },
    { name: 'Completed', count: data.task_overview?.completed || 0 },
    { name: 'Overdue', count: data.task_overview?.overdue || 0 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">
            Developer Workspace{user?.full_name ? ` — ${user.full_name.split(' ')[0]}` : ''}
          </h1>
          <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">
            Live overview of assigned projects, incoming client requests, tasks, and deadlines.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/app/available-projects" className="br-btn-secondary text-xs">
            <Compass className="w-4 h-4 text-emeraldAccent" /> Available Projects
          </Link>
          <Link to="/app/project-requests" className="br-btn-secondary text-xs">
            <Inbox className="w-4 h-4 text-mutedOrange" /> View Requests
          </Link>
          <Link to="/app/projects/new" className="br-btn-primary text-xs">
            <PlusCircle className="w-4 h-4" /> Create Project
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="br-card p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold uppercase text-mutedOlive">{s.label}</span>
                <Icon className={`w-4 h-4 ${s.color}`} />
              </div>
              <p className="text-2xl font-extrabold">{s.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Project Overview Table */}
        <div className="lg:col-span-7 br-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold">Project Overview</h2>
            <Link to="/app/projects" className="text-xs text-emeraldAccent font-semibold hover:underline">
              View All
            </Link>
          </div>
          {data.projects.length === 0 ? (
            <p className="text-sm text-mutedOlive">No assigned projects yet. Check Available Projects to accept one.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase text-mutedOlive border-b border-warmBorder">
                    <th className="py-2">Project</th>
                    <th className="py-2">Client</th>
                    <th className="py-2">Status</th>
                    <th className="py-2 text-right">Progress</th>
                  </tr>
                </thead>
                <tbody>
                  {data.projects.map((p: any) => (
                    <tr key={p.id} className="border-b border-warmBorder/50 last:border-none">
                      <td className="py-2.5 font-medium">
                        <Link to={`/app/projects/${p.id}/workspace`} className="text-emeraldAccent hover:underline">
                          {p.title}
                        </Link>
                      </td>
                      <td className="py-2.5 text-mutedOlive">{p.client_name || '—'}</td>
                      <td className="py-2.5 capitalize text-xs">{p.status.replace(/_/g, ' ')}</td>
                      <td className="py-2.5 text-right font-semibold">{p.progress_percent}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Task Overview Chart */}
        <div className="lg:col-span-5 br-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold">Task Overview</h2>
            <Link to="/app/tasks" className="text-xs text-emeraldAccent font-semibold hover:underline inline-flex items-center gap-1">
              <Kanban className="w-3.5 h-3.5" /> Task Board
            </Link>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={taskChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6E4DC" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#267A58" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Client Requests */}
        <div className="lg:col-span-6 br-card p-6">
          <h2 className="text-lg font-bold mb-3">Open Client Requests</h2>
          {data.recent_requests.length === 0 ? (
            <p className="text-sm text-mutedOlive">No open unassigned client requests right now.</p>
          ) : (
            <div className="space-y-2.5">
              {data.recent_requests.map((r: any) => (
                <div key={r.id} className="p-3 rounded-lg bg-ivory dark:bg-[#222721] flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm">{r.title}</p>
                    <p className="text-xs text-mutedOlive">
                      {r.category} • {r.priority} priority {r.client_name ? `• ${r.client_name}` : ''}
                    </p>
                  </div>
                  <Link to="/app/available-projects" className="br-btn-secondary text-xs shrink-0">
                    Review
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="lg:col-span-6 br-card p-6">
          <h2 className="text-lg font-bold mb-3">Recent Activity</h2>
          {data.recent_activity.length === 0 ? (
            <p className="text-sm text-mutedOlive">No recent activity logged.</p>
          ) : (
            <div className="space-y-2.5 text-sm">
              {data.recent_activity.map((a: any) => (
                <div key={a.id} className="flex justify-between gap-3 border-b border-warmBorder/50 pb-2 last:border-none">
                  <span>{a.action}</span>
                  <span className="text-xs text-mutedOlive shrink-0">
                    {new Date(a.created_at).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
