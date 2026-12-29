import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { jsPDF } from 'jspdf';
import {
  ListTodo,
  Flag,
  Clock,
  CheckCircle2,
  BarChart3,
  Plus,
  Trash2,
  AlertTriangle,
  FileDown,
} from 'lucide-react';
import { api } from '../../services/api';
import { Project } from '../../types';
import { useToast } from '../../contexts/ToastContext';
import { EmptyState } from '../../components/EmptyState';

export const TaskManagementPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['dev-tasks', projectId],
    queryFn: async () =>
      projectId
        ? (await api.get(`/tasks/${projectId}`)).data
        : (await api.get('/developer/tasks')).data,
  });

  const filtered = tasks.filter((t: any) => {
    const matchesSearch = !search || t.title.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Task Management</h1>
          <p className="text-sm text-mutedOlive">Track priorities, deadlines, and overdue tasks across your builds.</p>
        </div>
        {projectId && (
          <Link to={`/app/projects/${projectId}/workspace`} className="br-btn-primary text-xs">
            Open Kanban Board
          </Link>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          className="br-input flex-1"
          placeholder="Search tasks..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="br-input sm:w-44" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
        </select>
      </div>

      {isLoading ? (
        <div className="br-card h-48 animate-pulse" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ListTodo}
          title="No tasks found"
          description="Create tasks inside a project's Development Workspace or Planning page."
        />
      ) : (
        <div className="br-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase text-mutedOlive border-b border-warmBorder">
                <th className="p-4">Task</th>
                {!projectId && <th className="p-4">Project</th>}
                <th className="p-4">Status</th>
                <th className="p-4">Priority</th>
                <th className="p-4">Due Date</th>
                <th className="p-4 text-right">Progress</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t: any) => (
                <tr key={t.id} className="border-b border-warmBorder/50 last:border-none">
                  <td className="p-4 font-medium">
                    <div className="flex items-center gap-2">
                      <span>{t.title}</span>
                      {t.is_overdue && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FDF3EC] text-mutedOrange text-[11px] font-bold">
                          <AlertTriangle className="w-3 h-3" /> Overdue
                        </span>
                      )}
                    </div>
                  </td>
                  {!projectId && <td className="p-4 text-mutedOlive">{t.project_title}</td>}
                  <td className="p-4 capitalize">{t.status.replace('_', ' ')}</td>
                  <td className="p-4 capitalize">{t.priority}</td>
                  <td className="p-4 text-mutedOlive">{t.due_date || '—'}</td>
                  <td className="p-4 text-right font-semibold text-emeraldAccent">{t.progress_percent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export const MilestonesPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();

  const { data: milestones = [], isLoading } = useQuery({
    queryKey: ['dev-milestones', projectId],
    queryFn: async () =>
      projectId
        ? (await api.get(`/planning/${projectId}`)).data.milestones
        : (await api.get('/developer/milestones')).data,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Milestones</h1>
        <p className="text-sm text-mutedOlive">Delivery phases, target dates, and completion status.</p>
      </div>
      {isLoading ? (
        <div className="br-card h-48 animate-pulse" />
      ) : milestones.length === 0 ? (
        <EmptyState icon={Flag} title="No milestones yet" description="Generate or add milestones in Project Planning." />
      ) : (
        <div className="space-y-3">
          {milestones.map((m: any) => (
            <div key={m.id} className="br-card p-5 flex items-center justify-between gap-4">
              <div>
                <span className="px-2 py-0.5 rounded bg-softLime text-charcoal text-xs font-semibold">{m.phase_name}</span>
                <h3 className="font-bold mt-1">{m.title}</h3>
                {m.project_title && <p className="text-xs text-mutedOlive">{m.project_title}</p>}
              </div>
              <div className="text-right text-xs">
                <p className="font-semibold capitalize">{m.status}</p>
                <p className="text-mutedOlive">{m.due_date || 'No due date'}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const TimeTrackingPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [hours, setHours] = useState('2.5');
  const [description, setDescription] = useState('');

  const { data: entries = [], isLoading } = useQuery({
    queryKey: ['time-entries', projectId],
    queryFn: async () => (await api.get(`/developer/time-entries/${projectId}`)).data,
    enabled: !!projectId,
  });

  const logMutation = useMutation({
    mutationFn: async () =>
      api.post(`/developer/time-entries/${projectId}`, { hours: Number(hours), description }),
    onSuccess: () => {
      setDescription('');
      queryClient.invalidateQueries({ queryKey: ['time-entries', projectId] });
      showToast('Time entry logged.', 'success');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/developer/time-entries/${projectId}/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['time-entries', projectId] }),
  });

  const totalHours = entries.reduce((acc: number, e: any) => acc + Number(e.hours || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Time Tracking</h1>
          <p className="text-sm text-mutedOlive">Log engineering hours against this project.</p>
        </div>
        <div className="br-card px-4 py-2 text-sm font-bold text-emeraldAccent">
          Total: {totalHours.toFixed(1)} hrs
        </div>
      </div>

      <div className="br-card p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <div>
          <label className="br-label">Hours</label>
          <input type="number" step="0.25" min="0.25" className="br-input" value={hours} onChange={(e) => setHours(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="br-label">Work Description</label>
          <input
            type="text"
            className="br-input"
            placeholder="Implemented API auth & tests"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <button onClick={() => logMutation.mutate()} disabled={logMutation.isPending} className="br-btn-primary">
          <Plus className="w-4 h-4" /> Log Time
        </button>
      </div>

      {isLoading ? (
        <div className="br-card h-32 animate-pulse" />
      ) : entries.length === 0 ? (
        <EmptyState icon={Clock} title="No time logged yet" description="Record your development hours above." />
      ) : (
        <div className="space-y-2.5">
          {entries.map((e: any) => (
            <div key={e.id} className="br-card p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm">{e.description || 'Development work'}</p>
                <p className="text-xs text-mutedOlive">{e.logged_date}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-bold text-emeraldAccent text-sm">{e.hours}h</span>
                <button onClick={() => deleteMutation.mutate(e.id)} className="text-mutedOlive hover:text-mutedOrange">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const CompletedProjectsPage: React.FC = () => {
  const { data: projects = [], isLoading } = useQuery<Project[]>({
    queryKey: ['projects', 'completed'],
    queryFn: async () => (await api.get('/projects', { params: { status: 'completed' } })).data,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Completed Projects</h1>
        <p className="text-sm text-mutedOlive">Successfully delivered projects and final handover archives.</p>
      </div>
      {isLoading ? (
        <div className="br-card h-40 animate-pulse" />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No completed projects yet"
          description="Projects marked completed via Final Submission will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((p) => (
            <div key={p.id} className="br-card p-6 space-y-2">
              <span className="px-2.5 py-0.5 rounded-full bg-softLime text-charcoal text-xs font-semibold">Completed</span>
              <h3 className="text-lg font-bold">{p.title}</h3>
              <p className="text-xs text-mutedOlive">Client: {p.client_name || 'N/A'}</p>
              <Link to={`/app/projects/${p.id}/submission`} className="br-btn-secondary text-xs inline-flex mt-2">
                View Final Submission
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ProjectReportsPage: React.FC = () => {
  const [selectedId, setSelectedId] = useState('');
  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ['projects'],
    queryFn: async () => (await api.get('/projects')).data,
  });

  useEffect(() => {
    if (!selectedId && projects.length > 0) setSelectedId(projects[0].id);
  }, [projects, selectedId]);

  const { data: report, isLoading } = useQuery({
    queryKey: ['project-report', selectedId],
    queryFn: async () => (await api.get(`/developer/reports/${selectedId}`)).data,
    enabled: !!selectedId,
  });

  const exportReportPdf = () => {
    if (!report) return;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(`Project Status Report: ${report.project.title}`, 48, 56);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    const lines = [
      `Client: ${report.project.client_name || 'N/A'}`,
      `Status: ${report.project.status} (${report.project.progress_percent}%)`,
      `Tasks: ${report.tasks.completed}/${report.tasks.total} completed (${report.tasks.overdue} overdue)`,
      `Milestones: ${report.milestones.completed}/${report.milestones.total} completed`,
      `Scope Changes Logged: ${report.scope_changes_count}`,
      `Total Logged Hours: ${report.total_logged_hours} hrs`,
      `Latest Budget Estimate: ${report.latest_budget ? `${report.budget_currency} ${report.latest_budget}` : 'Not calculated'}`,
    ];
    lines.forEach((l, i) => doc.text(l, 48, 96 + i * 22));
    doc.save(`${report.project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-report.pdf`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Project Reports</h1>
          <p className="text-sm text-mutedOlive">Real-time progress, task, scope, time, and budget summaries.</p>
        </div>
        <div className="flex gap-2">
          {projects.length > 0 && (
            <select className="br-input sm:w-60" value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          )}
          {report && (
            <button onClick={exportReportPdf} className="br-btn-primary text-xs shrink-0">
              <FileDown className="w-4 h-4" /> Export PDF
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="br-card h-48 animate-pulse" />
      ) : !report ? (
        <EmptyState icon={BarChart3} title="No project selected" description="Create or accept a project to view reports." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="br-card p-5">
            <p className="text-xs uppercase text-mutedOlive font-semibold">Tasks Completed</p>
            <p className="text-2xl font-extrabold mt-1">
              {report.tasks.completed} / {report.tasks.total}
            </p>
            <p className="text-xs text-mutedOrange mt-1">{report.tasks.overdue} overdue</p>
          </div>
          <div className="br-card p-5">
            <p className="text-xs uppercase text-mutedOlive font-semibold">Milestones</p>
            <p className="text-2xl font-extrabold mt-1">
              {report.milestones.completed} / {report.milestones.total}
            </p>
          </div>
          <div className="br-card p-5">
            <p className="text-xs uppercase text-mutedOlive font-semibold">Logged Hours</p>
            <p className="text-2xl font-extrabold mt-1 text-emeraldAccent">{report.total_logged_hours}h</p>
          </div>
          <div className="br-card p-5">
            <p className="text-xs uppercase text-mutedOlive font-semibold">Latest Estimate</p>
            <p className="text-2xl font-extrabold mt-1">
              {report.latest_budget ? `${report.budget_currency} ${Number(report.latest_budget).toLocaleString()}` : '—'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
