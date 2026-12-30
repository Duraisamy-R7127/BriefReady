import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Sparkles, Plus, Calendar, CheckCircle2, Trash2 } from 'lucide-react';
import { api } from '../../services/api';
import { Milestone, ProjectTask } from '../../types';
import { useToast } from '../../contexts/ToastContext';
import { ReadinessMeter } from '../../components/ReadinessMeter';

export const ProjectPlanningPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [view, setView] = useState<'timeline' | 'kanban'>('timeline');
  const [mTitle, setMTitle] = useState('');
  const [mDate, setMDate] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['planning', projectId],
    queryFn: async () => (await api.get(`/planning/${projectId}`)).data,
  });

  const generateMutation = useMutation({
    mutationFn: async () => (await api.post(`/planning/${projectId}/generate`)).data,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['planning', projectId] });
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
      showToast(`Generated ${res.milestones_created} milestones & ${res.tasks_created} tasks.`, 'success');
    },
  });

  const addMilestone = useMutation({
    mutationFn: async () =>
      api.post(`/planning/${projectId}/milestones`, {
        title: mTitle,
        due_date: mDate || null,
        phase_name: 'Custom Phase',
      }),
    onSuccess: () => {
      setMTitle('');
      setMDate('');
      queryClient.invalidateQueries({ queryKey: ['planning', projectId] });
      showToast('Milestone added.', 'success');
    },
  });

  const milestones: Milestone[] = data?.milestones || [];
  const tasks: ProjectTask[] = data?.tasks || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Project Planning</h1>
          <p className="text-sm text-mutedOlive">Phases, milestones, deadlines, and deliverables.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setView(view === 'timeline' ? 'kanban' : 'timeline')}
            className="br-btn-secondary"
          >
            {view === 'timeline' ? 'Switch to Kanban' : 'Switch to Timeline'}
          </button>
          <button onClick={() => generateMutation.mutate()} className="br-btn-primary">
            <Sparkles className="w-4 h-4" /> Auto-Generate Plan
          </button>
        </div>
      </div>

      <div className="br-card p-5 flex flex-col sm:flex-row gap-3 items-end">
        <div className="flex-1">
          <label className="br-label">Add Milestone</label>
          <input
            type="text"
            className="br-input"
            placeholder="Milestone title"
            value={mTitle}
            onChange={(e) => setMTitle(e.target.value)}
          />
        </div>
        <div>
          <label className="br-label">Due Date</label>
          <input type="date" className="br-input" value={mDate} onChange={(e) => setMDate(e.target.value)} />
        </div>
        <button disabled={!mTitle.trim()} onClick={() => addMilestone.mutate()} className="br-btn-secondary">
          <Plus className="w-4 h-4" /> Add
        </button>
      </div>

      {isLoading ? (
        <div className="br-card h-48 animate-pulse" />
      ) : view === 'timeline' ? (
        <div className="space-y-4">
          {milestones.map((m) => (
            <div key={m.id} className="br-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded bg-softLime text-charcoal text-xs font-semibold">{m.phase_name}</span>
                  <span className="text-xs text-mutedOlive capitalize">{m.status}</span>
                </div>
                <h3 className="font-bold text-base">{m.title}</h3>
                <p className="text-sm text-mutedOlive">{m.description}</p>
              </div>
              <div className="text-xs text-mutedOlive flex items-center gap-1.5 shrink-0">
                <Calendar className="w-4 h-4 text-emeraldAccent" /> {m.due_date || 'No date'}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['todo', 'in_progress', 'completed'] as const).map((col) => (
            <div key={col} className="br-card p-4 space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-emeraldAccent">
                {col.replace('_', ' ')} ({tasks.filter((t) => t.status === col).length})
              </h3>
              {tasks
                .filter((t) => t.status === col)
                .map((t) => (
                  <div key={t.id} className="p-3 rounded-lg bg-ivory dark:bg-[#222721] text-sm">
                    <p className="font-semibold">{t.title}</p>
                    <p className="text-xs text-mutedOlive mt-1">{t.priority} • {t.progress_percent}%</p>
                  </div>
                ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const DevelopmentWorkspacePage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('medium');
  const [assignee, setAssignee] = useState('');

  const { data: tasks = [], isLoading } = useQuery<ProjectTask[]>({
    queryKey: ['tasks', projectId],
    queryFn: async () => (await api.get(`/tasks/${projectId}`)).data,
  });

  const { data: activity = [] } = useQuery({
    queryKey: ['activity', projectId],
    queryFn: async () => (await api.get(`/projects/${projectId}/activity`)).data,
  });

  const createTask = useMutation({
    mutationFn: async () =>
      api.post(`/tasks/${projectId}`, { title, priority, assignee_name: assignee }),
    onSuccess: () => {
      setTitle('');
      setAssignee('');
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
      queryClient.invalidateQueries({ queryKey: ['activity', projectId] });
      showToast('Task created.', 'success');
    },
  });

  const updateTask = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<ProjectTask> }) =>
      api.patch(`/tasks/${projectId}/${id}`, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
      queryClient.invalidateQueries({ queryKey: ['activity', projectId] });
    },
  });

  const deleteTask = useMutation({
    mutationFn: async (id: string) => api.delete(`/tasks/${projectId}/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks', projectId] }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Development Workspace</h1>
        <p className="text-sm text-mutedOlive">Manage tasks, assignees, progress, and live project activity.</p>
      </div>

      <div className="br-card p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <div className="sm:col-span-2">
          <label className="br-label">New Task Title</label>
          <input
            type="text"
            className="br-input"
            placeholder="e.g., Implement OAuth login endpoint"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div>
          <label className="br-label">Assignee</label>
          <input
            type="text"
            className="br-input"
            placeholder="Developer name"
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <select className="br-input" value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <button disabled={!title.trim()} onClick={() => createTask.mutate()} className="br-btn-primary shrink-0">
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="br-card h-48 animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {(['todo', 'in_progress', 'completed'] as const).map((col) => (
            <div key={col} className="br-card p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-warmBorder dark:border-[#3A4238] pb-2">
                <h2 className="text-sm font-bold uppercase tracking-wider text-emeraldAccent">
                  {col === 'todo' ? 'To Do' : col === 'in_progress' ? 'In Progress' : 'Completed'}
                </h2>
                <span className="text-xs font-semibold text-mutedOlive">
                  {tasks.filter((t) => t.status === col).length}
                </span>
              </div>

              {tasks
                .filter((t) => t.status === col)
                .map((t) => (
                  <div key={t.id} className="p-3.5 rounded-lg bg-ivory dark:bg-[#222721] space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-sm">{t.title}</p>
                      <button onClick={() => deleteTask.mutate(t.id)} className="text-mutedOlive hover:text-mutedOrange">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-mutedOlive">
                      <span className="capitalize px-2 py-0.5 rounded bg-white dark:bg-darkSurface">{t.priority}</span>
                      {t.assignee_name && <span>• {t.assignee_name}</span>}
                      <span>• {t.progress_percent}%</span>
                    </div>
                    <div className="flex gap-1.5 pt-1">
                      {col !== 'todo' && (
                        <button
                          onClick={() => updateTask.mutate({ id: t.id, patch: { status: 'todo', progress_percent: 0 } })}
                          className="text-[11px] px-2 py-1 rounded bg-white dark:bg-darkSurface border border-warmBorder"
                        >
                          To Do
                        </button>
                      )}
                      {col !== 'in_progress' && (
                        <button
                          onClick={() =>
                            updateTask.mutate({ id: t.id, patch: { status: 'in_progress', progress_percent: 50 } })
                          }
                          className="text-[11px] px-2 py-1 rounded bg-white dark:bg-darkSurface border border-warmBorder"
                        >
                          In Progress
                        </button>
                      )}
                      {col !== 'completed' && (
                        <button
                          onClick={() =>
                            updateTask.mutate({ id: t.id, patch: { status: 'completed', progress_percent: 100 } })
                          }
                          className="text-[11px] px-2 py-1 rounded bg-emeraldAccent text-white inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Done
                        </button>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          ))}
        </div>
      )}

      <div className="br-card p-5">
        <h3 className="font-semibold text-sm mb-3">Activity History</h3>
        <div className="space-y-2 max-h-48 overflow-y-auto text-xs">
          {activity.map((a: any) => (
            <div key={a.id} className="flex justify-between text-mutedOlive border-b border-warmBorder/50 pb-1.5">
              <span className="text-charcoal dark:text-[#F2F2EC]">{a.action}</span>
              <span>{new Date(a.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const ClientProjectProgressPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['project-progress-overview', projectId],
    queryFn: async () => (await api.get(`/projects/${projectId}/progress-overview`)).data,
    enabled: !!projectId,
  });

  if (isLoading) return <div className="br-card h-64 animate-pulse" />;
  if (isError || !data) {
    return (
      <div className="br-card p-6 text-sm text-mutedOrange">
        Unable to load project progress. Please refresh or check your permissions.
      </div>
    );
  }

  const { project, developer, latest_approval, milestones, tasks_summary } = data;

  const stageLabel =
    project.status === 'APPROVED'
      ? 'Project Planning'
      : project.status === 'IN_DEVELOPMENT'
      ? 'In Development'
      : project.status === 'FINAL_REVIEW'
      ? 'Final Review'
      : project.status === 'COMPLETED'
      ? 'Completed'
      : project.status.replace(/_/g, ' ');

  const approvalLabel =
    latest_approval?.status === 'approved' || project.status === 'APPROVED'
      ? 'Approved'
      : latest_approval?.status?.replace(/_/g, ' ') || 'Pending';

  return (
    <div className="space-y-6">
      <div className="br-card p-6 space-y-3 border-l-4 border-l-emeraldAccent">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-emeraldAccent">
              Project Progress
            </span>
            <h1 className="text-2xl font-bold mt-0.5">{project.title}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="px-3 py-1 rounded-full bg-softLime text-charcoal text-xs font-semibold">
              Approval: {approvalLabel}
            </span>
            <span className="px-3 py-1 rounded-full bg-ivory dark:bg-[#222721] text-xs font-semibold">
              Stage: {stageLabel}
            </span>
          </div>
        </div>
        <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">
          {project.description || 'No project description provided.'}
        </p>
        {project.status === 'APPROVED' && (
          <div className="p-3.5 rounded-lg bg-softLime/50 dark:bg-emeraldAccent/20 text-sm font-medium text-charcoal dark:text-[#F2F2EC]">
            Your project brief has been approved. The developer is now preparing the project plan.
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Progress */}
        <div className="br-card p-5 space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-mutedOlive">Current Progress</h2>
          <p className="text-3xl font-extrabold text-emeraldAccent">{project.progress_percent ?? 0}%</p>
          <div className="w-full h-2.5 rounded-full bg-ivory dark:bg-[#222721] overflow-hidden">
            <div
              className="h-full bg-emeraldAccent rounded-full transition-all"
              style={{ width: `${project.progress_percent ?? 0}%` }}
            />
          </div>
          <p className="text-xs text-mutedOlive">
            Tasks: {tasks_summary?.completed || 0} / {tasks_summary?.total || 0} completed
          </p>
        </div>

        {/* Developer Details */}
        <div className="br-card p-5 space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-mutedOlive">Assigned Developer</h2>
          {developer ? (
            <>
              <p className="font-bold text-base">{developer.full_name}</p>
              <p className="text-xs text-mutedOlive">{developer.email}</p>
              <p className="text-xs capitalize text-emeraldAccent font-semibold">
                {developer.experience_level || 'Developer'} {developer.job_title ? `• ${developer.job_title}` : ''}
              </p>
            </>
          ) : (
            <p className="text-sm text-mutedOlive">Awaiting developer assignment.</p>
          )}
        </div>

        {/* Timeline */}
        <div className="br-card p-5 space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-mutedOlive">Project Timeline</h2>
          <p className="text-sm">
            <strong>Target Deadline:</strong> {project.target_deadline || 'To be scheduled'}
          </p>
          {latest_approval?.decided_at && (
            <p className="text-xs text-mutedOlive">
              Brief Approved: {new Date(latest_approval.decided_at).toLocaleString()}
            </p>
          )}
        </div>
      </div>

      {projectId && <ReadinessMeter projectId={projectId} />}

      {/* Upcoming Milestones */}
      <div className="br-card p-6 space-y-4">
        <h2 className="text-lg font-bold">Upcoming Milestones</h2>
        {milestones.length === 0 ? (
          <p className="text-sm text-mutedOlive">
            No milestones published yet. The developer is preparing your project plan.
          </p>
        ) : (
          <div className="space-y-3">
            {milestones.map((m: any) => (
              <div
                key={m.id}
                className="p-4 rounded-lg bg-ivory dark:bg-[#222721] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <span className="px-2 py-0.5 rounded bg-softLime text-charcoal text-[11px] font-semibold">
                    {m.phase_name}
                  </span>
                  <h3 className="font-semibold text-sm mt-1">{m.title}</h3>
                  {m.description && <p className="text-xs text-mutedOlive">{m.description}</p>}
                </div>
                <div className="text-xs text-mutedOlive flex items-center gap-1.5 shrink-0">
                  <Calendar className="w-3.5 h-3.5 text-emeraldAccent" />
                  <span>{m.due_date || 'TBD'}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
