import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  FolderKanban,
  Activity,
  CheckCircle2,
  Clock,
  AlertCircle,
  PlusCircle,
  Calendar,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { EmptyState } from '../../components/EmptyState';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: async () => (await api.get('/projects/dashboard/summary')).data,
  });

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-56 bg-warmBorder rounded" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="br-card h-28" />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="br-card p-6 text-sm text-mutedOrange">
        Unable to load dashboard metrics. Please refresh or check your backend connection.
      </div>
    );
  }

  const stats = [
    { label: 'Total Projects', value: data.total_projects, icon: FolderKanban, color: 'text-emeraldAccent' },
    { label: 'Active Projects', value: data.active_projects, icon: Activity, color: 'text-emeraldAccent' },
    { label: 'Completed', value: data.completed_projects, icon: CheckCircle2, color: 'text-emeraldAccent' },
    { label: 'Pending Approvals', value: data.pending_approvals, icon: Clock, color: 'text-mutedOrange' },
    { label: 'Needs Clarification', value: data.requirements_awaiting_clarification, icon: AlertCircle, color: 'text-mutedOrange' },
  ];

  const taskChartData = [
    { name: 'To Do', count: data.task_completion?.todo || 0 },
    { name: 'In Progress', count: data.task_completion?.in_progress || 0 },
    { name: 'Completed', count: data.task_completion?.completed || 0 },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">
            Welcome back{user?.full_name ? `, ${user.full_name.split(' ')[0]}` : ''}
          </h1>
          <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">
            Live metrics aggregated directly from your workspace database.
          </p>
        </div>
        <div className="flex gap-2.5">
          <Link to="/app/projects" className="br-btn-secondary">
            <FolderKanban className="w-4 h-4" /> All Projects
          </Link>
          <Link to="/app/projects/new" className="br-btn-primary">
            <PlusCircle className="w-4 h-4" /> New Project
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="br-card-interactive p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-mutedOlive">{s.label}</span>
                <div className="w-8 h-8 rounded-lg bg-ivory dark:bg-[#222721] flex items-center justify-center">
                  <Icon className={`w-4 h-4 ${s.color}`} />
                </div>
              </div>
              <p className="text-3xl font-extrabold">{s.value}</p>
            </div>
          );
        })}
      </div>

      {data.total_projects === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Create your first project to capture client requirements, run AI analysis, and generate a client-ready brief."
          action={
            <Link to="/app/projects/new" className="br-btn-primary">
              <PlusCircle className="w-4 h-4" /> Create Your First Project
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Task Completion Chart */}
          <div className="lg:col-span-6 br-card p-6">
            <h2 className="text-lg font-semibold mb-4">Task Completion Breakdown</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={taskChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6E4DC" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#267A58" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Project Progress */}
          <div className="lg:col-span-6 br-card p-6">
            <h2 className="text-lg font-semibold mb-4">Project Progress</h2>
            <div className="space-y-4">
              {data.project_progress.map((p: any) => (
                <Link
                  key={p.id}
                  to={`/app/projects/${p.id}/request`}
                  className="block p-3 rounded-lg hover:bg-ivory dark:hover:bg-[#222721] transition-colors"
                >
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="font-medium truncate">{p.title}</span>
                    <span className="text-xs font-semibold text-emeraldAccent">{p.progress_percent}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-ivory dark:bg-[#222721] overflow-hidden">
                    <div
                      className="h-full bg-emeraldAccent rounded-full transition-all"
                      style={{ width: `${p.progress_percent}%` }}
                    />
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Upcoming Milestones */}
          <div className="lg:col-span-6 br-card p-6">
            <h2 className="text-lg font-semibold mb-4">Upcoming Milestones</h2>
            {data.upcoming_milestones.length === 0 ? (
              <p className="text-sm text-mutedOlive">No upcoming milestones scheduled yet.</p>
            ) : (
              <div className="space-y-3">
                {data.upcoming_milestones.map((m: any) => (
                  <div key={m.id} className="flex items-center justify-between p-3 rounded-lg bg-ivory dark:bg-[#222721]">
                    <div>
                      <p className="text-sm font-medium">{m.title}</p>
                      <p className="text-xs text-mutedOlive">{m.phase_name}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs text-mutedOlive">
                      <Calendar className="w-3.5 h-3.5" />
                      {m.due_date || 'TBD'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Activity */}
          <div className="lg:col-span-6 br-card p-6">
            <h2 className="text-lg font-semibold mb-4">Recent Activity</h2>
            {data.recent_activity.length === 0 ? (
              <p className="text-sm text-mutedOlive">No recent activity logged.</p>
            ) : (
              <div className="space-y-3">
                {data.recent_activity.map((act: any) => (
                  <div key={act.id} className="flex items-start justify-between gap-3 text-sm border-b border-warmBorder dark:border-[#3A4238] pb-2.5 last:border-none">
                    <span>{act.action}</span>
                    <span className="text-xs text-mutedOlive shrink-0">
                      {new Date(act.created_at).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
