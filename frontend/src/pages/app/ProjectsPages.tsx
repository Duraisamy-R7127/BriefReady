import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PlusCircle, Search, Trash2, ArrowRight, FolderKanban } from 'lucide-react';
import { api } from '../../services/api';
import { Project } from '../../types';
import { EmptyState } from '../../components/EmptyState';
import { useToast } from '../../contexts/ToastContext';
import { useAuth } from '../../contexts/AuthContext';

export const ProjectsListPage: React.FC = () => {
  const { user } = useAuth();
  const isDeveloper = user?.role === 'developer' || user?.role === 'owner' || user?.role === 'admin';
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: projects = [], isLoading } = useQuery<Project[]>({
    queryKey: ['projects', search, statusFilter],
    queryFn: async () =>
      (await api.get('/projects', { params: { search: search || undefined, status: statusFilter } })).data,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/projects/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      showToast('Project deleted.', 'info');
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">My Projects</h1>
          <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">
            {isDeveloper
              ? 'Accepted and assigned client projects you are building.'
              : 'Your submitted projects and their live delivery status.'}
          </p>
        </div>
        {!isDeveloper && (
          <Link to="/app/projects/new" className="br-btn-primary">
            <PlusCircle className="w-4 h-4" /> Submit Project
          </Link>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-mutedOlive absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by project title, client, or category..."
            className="br-input pl-10"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="br-input sm:w-48"
        >
          <option value="all">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="clarifying">Clarifying</option>
          <option value="brief_ready">Brief Ready</option>
          <option value="in_review">In Review</option>
          <option value="approved">Approved</option>
          <option value="in_development">In Development</option>
          <option value="completed">Completed</option>
        </select>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="br-card h-44 animate-pulse" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No matching projects"
          description="Create a new project or adjust your search filters."
          action={
            <Link to="/app/projects/new" className="br-btn-primary">
              <PlusCircle className="w-4 h-4" /> New Project
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((p) => (
            <div key={p.id} className="br-card p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-softLime/70 text-charcoal text-xs font-semibold capitalize">
                    {p.status.replace('_', ' ')}
                  </span>
                  <button
                    onClick={() => {
                      if (window.confirm(`Delete project "${p.title}"? This cannot be undone.`)) {
                        deleteMutation.mutate(p.id);
                      }
                    }}
                    className="text-mutedOlive hover:text-mutedOrange p-1"
                    title="Delete project"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <h3 className="text-lg font-bold mb-1">{p.title}</h3>
                <p className="text-xs text-mutedOlive mb-3">
                  {p.category} {p.client_name ? `• Client: ${p.client_name}` : ''}
                </p>
                <p className="text-sm text-mutedOlive dark:text-[#A5AA9E] line-clamp-2 mb-4">
                  {p.description || 'No description provided yet.'}
                </p>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-mutedOlive">Progress</span>
                  <span className="font-semibold text-emeraldAccent">{p.progress_percent}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-ivory dark:bg-[#222721] mb-4">
                  <div className="h-full bg-emeraldAccent rounded-full" style={{ width: `${p.progress_percent}%` }} />
                </div>
                <Link
                  to={isDeveloper ? `/app/projects/${p.id}/analysis` : `/app/projects/${p.id}/approvals`}
                  className="br-btn-secondary w-full"
                >
                  Open Project <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const CreateProjectPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [form, setForm] = useState({
    title: '',
    category: 'Web Application',
    target_audience: '',
    target_deadline: '',
    description: '',
    problem_statement: '',
    objectives: '',
    known_features: '',
    tech_preferences: '',
    estimated_budget: '',
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      (
        await api.post('/projects', {
          title: form.title,
          category: form.category,
          target_audience: form.target_audience,
          target_deadline: form.target_deadline || null,
          description: form.description,
          problem_statement: form.problem_statement,
          objectives: form.objectives,
          known_features: form.known_features,
          tech_preferences: form.tech_preferences.split(',').map((s) => s.trim()).filter(Boolean),
          estimated_budget: form.estimated_budget ? Number(form.estimated_budget) : null,
          is_open_for_developers: true,
        })
      ).data,
    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      showToast('Project request submitted! Developers can now review and accept it.', 'success');
      navigate(`/app/projects/${project.id}/analysis`);
    },
    onError: (err: any) => {
      showToast(err.response?.data?.detail || 'Could not submit project.', 'error');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.title.trim().length < 3 || form.description.trim().length < 10) {
      showToast('Please enter a project title and description (min 10 chars).', 'error');
      return;
    }
    createMutation.mutate();
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold">Submit Project Idea</h1>
        <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">
          Describe your project goals and known requirements. Once submitted, an available developer will accept and analyze it.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="br-card p-6 sm:p-8 space-y-5">
        <div>
          <label className="br-label">Project Title *</label>
          <input
            type="text"
            required
            className="br-input"
            placeholder="e.g., Telehealth Patient Booking Portal"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="br-label">Category</label>
            <select
              className="br-input"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              <option>Web Application</option>
              <option>Mobile App</option>
              <option>AI / SaaS Platform</option>
              <option>E-Commerce</option>
              <option>Internal Tool</option>
              <option>API & Integration</option>
            </select>
          </div>
          <div>
            <label className="br-label">Expected Timeline (Deadline)</label>
            <input
              type="date"
              className="br-input"
              value={form.target_deadline}
              onChange={(e) => setForm({ ...form, target_deadline: e.target.value })}
            />
          </div>
          <div>
            <label className="br-label">Estimated Budget (USD)</label>
            <input
              type="number"
              min={0}
              className="br-input"
              placeholder="5000"
              value={form.estimated_budget}
              onChange={(e) => setForm({ ...form, estimated_budget: e.target.value })}
            />
          </div>
        </div>

        <div>
          <label className="br-label">Project Description *</label>
          <textarea
            rows={4}
            required
            className="br-input"
            placeholder="Explain what you want to build and who will use it..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="br-label">Problem Statement (Optional)</label>
            <textarea
              rows={2}
              className="br-input"
              placeholder="What problem does this solve?"
              value={form.problem_statement}
              onChange={(e) => setForm({ ...form, problem_statement: e.target.value })}
            />
          </div>
          <div>
            <label className="br-label">Project Objectives</label>
            <textarea
              rows={2}
              className="br-input"
              placeholder="Key business goals..."
              value={form.objectives}
              onChange={(e) => setForm({ ...form, objectives: e.target.value })}
            />
          </div>
        </div>

        <div>
          <label className="br-label">Known Features / Requirements</label>
          <textarea
            rows={3}
            className="br-input"
            placeholder="List any known features (e.g., User login, Payment checkout, Admin dashboard)..."
            value={form.known_features}
            onChange={(e) => setForm({ ...form, known_features: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="br-label">Target Audience</label>
            <input
              type="text"
              className="br-input"
              placeholder="Patients, clinic staff"
              value={form.target_audience}
              onChange={(e) => setForm({ ...form, target_audience: e.target.value })}
            />
          </div>
          <div>
            <label className="br-label">Preferred Technologies (Optional, comma-separated)</label>
            <input
              type="text"
              className="br-input"
              placeholder="React, Python, PostgreSQL"
              value={form.tech_preferences}
              onChange={(e) => setForm({ ...form, tech_preferences: e.target.value })}
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Link to="/app/projects" className="br-btn-secondary">
            Cancel
          </Link>
          <button type="submit" disabled={createMutation.isPending} className="br-btn-primary">
            {createMutation.isPending ? 'Submitting...' : 'Submit Project Request'}
          </button>
        </div>
      </form>
    </div>
  );
};
