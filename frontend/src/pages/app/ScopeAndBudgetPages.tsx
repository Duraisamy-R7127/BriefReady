import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GitCompare, CheckCircle2, XCircle, DollarSign, AlertTriangle } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { DemoModeBanner } from '../../components/DemoModeBanner';

export const ScopeChangeDetectorPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { user } = useAuth();
  const isDeveloper = user?.role === 'developer' || user?.role === 'owner' || user?.role === 'admin';
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [newRequestText, setNewRequestText] = useState('');

  const { data: changes = [], isLoading } = useQuery({
    queryKey: ['scope-changes', projectId],
    queryFn: async () => (await api.get(`/scope-changes/${projectId}`)).data,
  });

  const analyzeMutation = useMutation({
    mutationFn: async () => (await api.post(`/scope-changes/${projectId}/analyze`, { new_request_text: newRequestText })).data,
    onSuccess: () => {
      setNewRequestText('');
      queryClient.invalidateQueries({ queryKey: ['scope-changes', projectId] });
      showToast('Scope change impact analysis generated.', 'success');
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Scope change analysis failed.', 'error'),
  });

  const decisionMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'approved' | 'rejected' }) =>
      api.post(`/scope-changes/${projectId}/${id}/decision`, {
        approval_status: status,
        approved_by: 'Client / Project Owner',
      }),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['scope-changes', projectId] });
      queryClient.invalidateQueries({ queryKey: ['brief', projectId] });
      showToast(`Change proposal ${vars.status}.`, 'success');
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">AI Scope Change Detector</h1>
        <p className="text-sm text-mutedOlive">
          Compare new client requests against the approved brief before updating your baseline.
        </p>
      </div>

      <DemoModeBanner />

      <div className="br-card p-6 space-y-4">
        <label className="br-label">New Client Request / Change Message</label>
        <textarea
          rows={4}
          className="br-input"
          placeholder="Paste the new client feature request or scope change email..."
          value={newRequestText}
          onChange={(e) => setNewRequestText(e.target.value)}
        />
        <button
          disabled={newRequestText.trim().length < 10 || analyzeMutation.isPending}
          onClick={() => analyzeMutation.mutate()}
          className="br-btn-primary"
        >
          <GitCompare className="w-4 h-4" />
          {analyzeMutation.isPending ? 'Comparing against baseline...' : 'Analyze Scope Impact'}
        </button>
      </div>

      {isLoading ? (
        <div className="br-card h-40 animate-pulse" />
      ) : (
        <div className="space-y-4">
          {changes.map((c: any) => (
            <div key={c.id} className="br-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-softLime text-charcoal text-xs font-semibold uppercase">
                  {c.approval_status.replace(/_/g, ' ')}
                </span>
                <span className="text-xs text-mutedOlive">{new Date(c.created_at).toLocaleString()}</span>
              </div>

              <p className="text-sm bg-ivory dark:bg-[#222721] p-3 rounded-lg">{c.new_request_text}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <h4 className="font-semibold text-emeraldAccent mb-1">New Requirements Detected</h4>
                  <ul className="list-disc pl-5 space-y-1">
                    {(c.new_requirements || []).map((r: string, i: number) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-1.5">
                  <h4 className="font-semibold text-mutedOrange">Impact Assessment</h4>
                  <p><strong>Timeline:</strong> {c.timeline_impact}</p>
                  <p><strong>Budget:</strong> {c.budget_impact}</p>
                  <p><strong>Effort:</strong> {c.effort_impact}</p>
                </div>
              </div>

              <p className="text-xs text-mutedOlive italic">{c.change_proposal}</p>

              {c.approval_status === 'pending_client_approval' && !isDeveloper && (
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => decisionMutation.mutate({ id: c.id, status: 'approved' })}
                    className="br-btn-primary text-xs"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Approve & Update Baseline
                  </button>
                  <button
                    onClick={() => decisionMutation.mutate({ id: c.id, status: 'rejected' })}
                    className="br-btn-secondary text-xs"
                  >
                    <XCircle className="w-4 h-4" /> Reject Change
                  </button>
                </div>
              )}
              {c.approval_status === 'pending_client_approval' && isDeveloper && (
                <p className="text-xs text-mutedOrange font-medium">
                  Awaiting client approval before updating the approved project brief baseline.
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const BudgetEstimatorPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    feature_count: 8,
    complexity: 'medium',
    integration_count: 2,
    team_size: 2,
    hourly_rate: 65,
    currency: 'USD',
  });

  const { data: estimates = [] } = useQuery({
    queryKey: ['budget', projectId],
    queryFn: async () => (await api.get(`/budget/${projectId}`)).data,
  });

  const calcMutation = useMutation({
    mutationFn: async () => (await api.post(`/budget/${projectId}/estimate`, form)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budget', projectId] });
      showToast('Approximate budget estimate calculated.', 'success');
    },
  });

  const latest = estimates[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Smart Budget Estimator</h1>
        <p className="text-sm text-mutedOlive">
          Transparent cost & hours breakdown. All figures are approximate estimates, not guaranteed quotations.
        </p>
      </div>

      <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FDF3EC] border border-mutedOrange/40 text-xs text-charcoal">
        <AlertTriangle className="w-4 h-4 text-mutedOrange shrink-0" />
        <span>
          <strong>Approximate Estimate Notice:</strong> Final pricing depends on confirmed client scope, integrations, and team velocity.
        </span>
      </div>

      <div className="br-card p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="br-label">Feature Count</label>
          <input
            type="number"
            min={1}
            className="br-input"
            value={form.feature_count}
            onChange={(e) => setForm({ ...form, feature_count: Number(e.target.value) })}
          />
        </div>
        <div>
          <label className="br-label">Complexity</label>
          <select
            className="br-input"
            value={form.complexity}
            onChange={(e) => setForm({ ...form, complexity: e.target.value })}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="enterprise">Enterprise</option>
          </select>
        </div>
        <div>
          <label className="br-label">Integrations</label>
          <input
            type="number"
            min={0}
            className="br-input"
            value={form.integration_count}
            onChange={(e) => setForm({ ...form, integration_count: Number(e.target.value) })}
          />
        </div>
        <div>
          <label className="br-label">Team Size</label>
          <input
            type="number"
            min={1}
            className="br-input"
            value={form.team_size}
            onChange={(e) => setForm({ ...form, team_size: Number(e.target.value) })}
          />
        </div>
        <div>
          <label className="br-label">Hourly Rate ({form.currency})</label>
          <input
            type="number"
            min={5}
            className="br-input"
            value={form.hourly_rate}
            onChange={(e) => setForm({ ...form, hourly_rate: Number(e.target.value) })}
          />
        </div>
        <div className="flex items-end">
          <button onClick={() => calcMutation.mutate()} disabled={calcMutation.isPending} className="br-btn-primary w-full">
            <DollarSign className="w-4 h-4" /> Calculate Estimate
          </button>
        </div>
      </div>

      {latest && (
        <div className="br-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-warmBorder pb-4">
            <div>
              <p className="text-xs font-semibold uppercase text-mutedOlive">Approximate Total</p>
              <h2 className="text-3xl font-extrabold text-emeraldAccent">
                {latest.currency} {Number(latest.total_estimated_cost).toLocaleString()}
              </h2>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold uppercase text-mutedOlive">Estimated Effort & Range</p>
              <p className="text-xl font-bold">{latest.estimated_hours} hrs</p>
              <p className="text-xs text-mutedOlive">
                Range: {latest.currency} {Math.round(Number(latest.total_estimated_cost) * 0.85).toLocaleString()} –{' '}
                {latest.currency} {Math.round(Number(latest.total_estimated_cost) * 1.25).toLocaleString()}
              </p>
            </div>
          </div>

          {latest.notes && (
            <p className="text-xs text-mutedOlive bg-ivory dark:bg-[#222721] p-3 rounded-lg">
              <strong>Explanation & Assumptions:</strong> {latest.notes}
            </p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-mutedOlive border-b border-warmBorder">
                  <th className="py-2">Category</th>
                  <th className="py-2">Hours</th>
                  <th className="py-2 text-right">Approx. Cost</th>
                </tr>
              </thead>
              <tbody>
                {(latest.breakdown || []).map((row: any) => (
                  <tr key={row.category} className="border-b border-warmBorder/50 last:border-none">
                    <td className="py-2.5 font-medium">{row.category}</td>
                    <td className="py-2.5">{row.hours} hrs</td>
                    <td className="py-2.5 text-right font-semibold">
                      {latest.currency} {Number(row.cost).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
