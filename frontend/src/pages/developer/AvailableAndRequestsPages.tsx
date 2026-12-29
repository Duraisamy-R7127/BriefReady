import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Compass, Search, CheckCircle2, Sparkles, XCircle, Inbox, ArrowRight } from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { EmptyState } from '../../components/EmptyState';

export const AvailableProjectsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [priority, setPriority] = useState('all');

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['available-projects', search, category, priority],
    queryFn: async () =>
      (
        await api.get('/developer/available-projects', {
          params: { search: search || undefined, category, priority },
        })
      ).data,
  });

  const interestMutation = useMutation({
    mutationFn: async (projectId: string) =>
      api.post(`/developer/available-projects/${projectId}/interest`, { note: 'Interested in building this project.' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['available-projects'] });
      showToast('Interest recorded and client notified.', 'success');
    },
  });

  const acceptMutation = useMutation({
    mutationFn: async (projectId: string) =>
      api.post(`/developer/available-projects/${projectId}/accept`, { note: 'Accepted project assignment.' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['available-projects'] });
      queryClient.invalidateQueries({ queryKey: ['developer-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      showToast('Project accepted and added to My Projects!', 'success');
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Could not accept project.', 'error'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold">Available Projects</h1>
        <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">
          Discover client-submitted projects open for developer assignment.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-mutedOlive absolute left-3.5 top-3" />
          <input
            type="text"
            className="br-input pl-10"
            placeholder="Search projects by title or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="br-input sm:w-48" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">All Categories</option>
          <option>Web Application</option>
          <option>Mobile App</option>
          <option>AI / SaaS Platform</option>
          <option>E-Commerce</option>
        </select>
        <select className="br-input sm:w-40" value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="all">All Priorities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {isLoading ? (
        <div className="br-card h-48 animate-pulse" />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No open projects right now"
          description="Client projects marked open for developers will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {projects.map((p: any) => (
            <div key={p.id} className="br-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-softLime text-charcoal text-xs font-semibold">
                  {p.category}
                </span>
                <span className="text-xs font-semibold capitalize text-mutedOrange">{p.priority} priority</span>
              </div>
              <div>
                <h3 className="text-lg font-bold">{p.title}</h3>
                <p className="text-sm text-mutedOlive mt-1">{p.description || 'No description provided.'}</p>
              </div>
              <div className="flex flex-wrap gap-3 text-xs text-mutedOlive">
                {p.client_name && <span>Client: {p.client_name}</span>}
                {p.estimated_budget && <span>Est. Budget: ${Number(p.estimated_budget).toLocaleString()}</span>}
                {p.target_deadline && <span>Deadline: {p.target_deadline}</span>}
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  onClick={() => interestMutation.mutate(p.id)}
                  disabled={p.my_assignment_status === 'interested'}
                  className="br-btn-secondary text-xs"
                >
                  <Sparkles className="w-3.5 h-3.5 text-emeraldAccent" />
                  {p.my_assignment_status === 'interested' ? 'Interest Sent' : 'Express Interest'}
                </button>
                <button onClick={() => acceptMutation.mutate(p.id)} className="br-btn-primary text-xs">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Accept Project
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ProjectRequestsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['developer-requests'],
    queryFn: async () => (await api.get('/developer/requests')).data,
  });

  const acceptMutation = useMutation({
    mutationFn: async (projectId: string) =>
      api.post(`/developer/available-projects/${projectId}/accept`, { note: 'Accepted via Project Requests' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['developer-requests'] });
      queryClient.invalidateQueries({ queryKey: ['developer-dashboard'] });
      showToast('Request accepted! Project assigned to you.', 'success');
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Cannot accept request.', 'error'),
  });

  const rejectMutation = useMutation({
    mutationFn: async (projectId: string) =>
      api.post(`/developer/requests/${projectId}/reject`, { note: 'Declined by developer' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['developer-requests'] });
      showToast('Request declined.', 'info');
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold">Incoming Project Requests</h1>
        <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">
          Review client requests, accept exclusive assignments, or decline.
        </p>
      </div>

      {isLoading ? (
        <div className="br-card h-48 animate-pulse" />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No project requests"
          description="Incoming client project requests will appear here."
        />
      ) : (
        <div className="space-y-4">
          {requests.map((r: any) => (
            <div key={r.project_id} className="br-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-softLime text-charcoal text-xs font-semibold uppercase">
                    {r.request_status}
                  </span>
                  <span className="text-xs text-mutedOlive">{r.category} • {r.priority}</span>
                </div>
                <h3 className="text-lg font-bold">{r.title}</h3>
                <p className="text-sm text-mutedOlive">{r.description}</p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                {r.request_status === 'assigned' ? (
                  <Link to={`/app/projects/${r.project_id}/request`} className="br-btn-primary text-xs">
                    Open Project <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                ) : (
                  <>
                    <button onClick={() => acceptMutation.mutate(r.project_id)} className="br-btn-primary text-xs">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Accept
                    </button>
                    <button onClick={() => rejectMutation.mutate(r.project_id)} className="br-btn-secondary text-xs">
                      <XCircle className="w-3.5 h-3.5" /> Decline
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
