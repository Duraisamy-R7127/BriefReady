import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Sparkles,
  Save,
  FileDown,
  Share2,
  CheckCircle2,
  MessageSquare,
  Clock,
  Copy,
} from 'lucide-react';
import { api } from '../../services/api';
import { Project, ProjectBrief } from '../../types';
import { useToast } from '../../contexts/ToastContext';
import { useAuth } from '../../contexts/AuthContext';
import { DemoModeBanner } from '../../components/DemoModeBanner';
import { exportBriefToPdf } from '../../utils/pdfExport';

export const ProjectBriefPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { user } = useAuth();
  const isDeveloper = user?.role === 'developer' || user?.role === 'owner' || user?.role === 'admin';
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: project } = useQuery<Project>({
    queryKey: ['project', projectId],
    queryFn: async () => (await api.get(`/projects/${projectId}`)).data,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['brief', projectId],
    queryFn: async () => (await api.get(`/briefs/${projectId}`)).data,
  });

  const [form, setForm] = useState<Partial<ProjectBrief>>({});
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (data?.brief) {
      setForm(data.brief);
      setDirty(false);
    }
  }, [data]);

  const generateMutation = useMutation({
    mutationFn: async () => (await api.post(`/briefs/${projectId}/generate`)).data,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['brief', projectId] });
      showToast(`Project Brief v${res.brief.current_version} generated (${res.ai_mode} mode).`, 'success');
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Brief generation failed.', 'error'),
  });

  const saveMutation = useMutation({
    mutationFn: async (note: string) =>
      (await api.put(`/briefs/${projectId}`, { ...form, change_note: note })).data,
    onSuccess: () => {
      setDirty(false);
      queryClient.invalidateQueries({ queryKey: ['brief', projectId] });
      showToast('Project brief saved.', 'success');
    },
  });

  // Autosave after 3.5s of inactivity when dirty
  useEffect(() => {
    if (!dirty || !data?.brief) return;
    const timer = setTimeout(() => {
      saveMutation.mutate('Autosave');
    }, 3500);
    return () => clearTimeout(timer);
  }, [dirty, form]);

  const updateListField = (key: keyof ProjectBrief, text: string) => {
    setDirty(true);
    setForm((prev) => ({
      ...prev,
      [key]: text.split('\n').map((s) => s.trim()).filter(Boolean),
    }));
  };

  if (isLoading) return <div className="br-card h-64 animate-pulse" />;

  const brief: ProjectBrief | null = data?.brief || null;
  const versions = data?.versions || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Project Brief Editor</h1>
          <p className="text-sm text-mutedOlive">
            {brief ? `Version v${brief.current_version} • Autosave enabled` : 'Generate a structured brief from your confirmed requirements.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isDeveloper && (
            <button
              onClick={() => generateMutation.mutate()}
              disabled={generateMutation.isPending}
              className="br-btn-secondary"
            >
              <Sparkles className="w-4 h-4 text-emeraldAccent" />
              {generateMutation.isPending ? 'Generating...' : brief ? 'Regenerate Brief' : 'Generate Brief'}
            </button>
          )}
          {brief && project && (
            <>
              {isDeveloper && (
                <button
                  onClick={() => saveMutation.mutate('Manual save')}
                  disabled={saveMutation.isPending}
                  className="br-btn-secondary"
                >
                  <Save className="w-4 h-4" /> Save
                </button>
              )}
              <button onClick={() => exportBriefToPdf(project, brief)} className="br-btn-primary">
                <FileDown className="w-4 h-4" /> Export PDF
              </button>
            </>
          )}
        </div>
      </div>

      {brief && <DemoModeBanner mode={brief.ai_mode} />}

      {!brief ? (
        <div className="br-card p-10 text-center space-y-4">
          <h2 className="text-xl font-bold">No Project Brief Generated Yet</h2>
          <p className="text-sm text-mutedOlive max-w-md mx-auto">
            Click "Generate Brief" to compile confirmed requirements and client Q&A into a 14-section professional brief.
          </p>
          <button onClick={() => generateMutation.mutate()} className="br-btn-primary">
            <Sparkles className="w-4 h-4" /> Generate Project Brief
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-9 br-card p-6 space-y-5">
            <div>
              <label className="br-label">Executive Summary</label>
              <textarea
                rows={3}
                className="br-input"
                value={form.executive_summary || ''}
                onChange={(e) => {
                  setDirty(true);
                  setForm({ ...form, executive_summary: e.target.value });
                }}
              />
            </div>

            <div>
              <label className="br-label">Problem Statement</label>
              <textarea
                rows={3}
                className="br-input"
                value={form.problem_statement || ''}
                onChange={(e) => {
                  setDirty(true);
                  setForm({ ...form, problem_statement: e.target.value });
                }}
              />
            </div>

            <div>
              <label className="br-label">Project Scope</label>
              <textarea
                rows={3}
                className="br-input"
                value={form.scope || ''}
                onChange={(e) => {
                  setDirty(true);
                  setForm({ ...form, scope: e.target.value });
                }}
              />
            </div>

            {(
              [
                ['objectives', 'Objectives (one per line)'],
                ['functional_requirements', 'Functional Requirements (one per line)'],
                ['non_functional_requirements', 'Non-Functional Requirements (one per line)'],
                ['user_roles', 'User Roles (one per line)'],
                ['modules', 'System Modules (one per line)'],
                ['technology_suggestions', 'Technology Suggestions (one per line)'],
                ['assumptions', 'Assumptions (one per line)'],
                ['constraints', 'Constraints (one per line)'],
                ['risks', 'Risks (one per line)'],
                ['deliverables', 'Deliverables (one per line)'],
                ['acceptance_criteria', 'Acceptance Criteria (one per line)'],
              ] as Array<[keyof ProjectBrief, string]>
            ).map(([key, label]) => (
              <div key={key}>
                <label className="br-label">{label}</label>
                <textarea
                  rows={3}
                  className="br-input"
                  value={((form[key] as string[]) || []).join('\n')}
                  onChange={(e) => updateListField(key, e.target.value)}
                />
              </div>
            ))}
          </div>

          <div className="lg:col-span-3 space-y-4">
            <div className="br-card p-5 space-y-3">
              <h3 className="font-semibold text-sm">Version History</h3>
              {versions.map((v: any) => (
                <div key={v.id} className="text-xs border-b border-warmBorder dark:border-[#3A4238] pb-2 last:border-none">
                  <div className="font-semibold">v{v.version_number}</div>
                  <div className="text-mutedOlive">{v.change_note}</div>
                  <div className="text-mutedOlive">{new Date(v.created_at).toLocaleString()}</div>
                </div>
              ))}
            </div>
            <Link to={`/app/projects/${projectId}/approvals`} className="br-btn-primary w-full">
              Request Client Approval
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export const PdfDocumentsPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { data: project } = useQuery<Project>({
    queryKey: ['project', projectId],
    queryFn: async () => (await api.get(`/projects/${projectId}`)).data,
  });
  const { data } = useQuery({
    queryKey: ['brief', projectId],
    queryFn: async () => (await api.get(`/briefs/${projectId}`)).data,
  });

  const brief: ProjectBrief | null = data?.brief || null;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">PDF Documents & Exports</h1>
      {!brief || !project ? (
        <div className="br-card p-8 text-center space-y-3">
          <p className="text-sm text-mutedOlive">Generate your Project Brief first to export a multi-page PDF.</p>
          <Link to={`/app/projects/${projectId}/brief`} className="br-btn-primary inline-flex">
            Go to Project Brief
          </Link>
        </div>
      ) : (
        <div className="br-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">{project.title} — Project Brief v{brief.current_version}</h2>
            <p className="text-sm text-mutedOlive">
              Includes executive summary, scope, requirements, architecture, risks, deliverables, and acceptance criteria.
            </p>
          </div>
          <button onClick={() => exportBriefToPdf(project, brief)} className="br-btn-primary shrink-0">
            <FileDown className="w-4 h-4" /> Download Multi-Page PDF
          </button>
        </div>
      )}
    </div>
  );
};

export const ClientApprovalPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const isDeveloper = user?.role === 'developer' || user?.role === 'owner' || user?.role === 'admin';
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [reviewerName, setReviewerName] = useState('');
  const [reviewerEmail, setReviewerEmail] = useState('');
  const [decisionNote, setDecisionNote] = useState('');
  const [decisionError, setDecisionError] = useState('');

  const { data: project } = useQuery<Project>({
    queryKey: ['project', projectId],
    queryFn: async () => (await api.get(`/projects/${projectId}`)).data,
  });

  useEffect(() => {
    if (project) {
      if (!reviewerName && project.client_name) setReviewerName(project.client_name);
      if (!reviewerEmail && project.client_email) setReviewerEmail(project.client_email);
    }
  }, [project]);

  const { data: approvals = [], isLoading } = useQuery({
    queryKey: ['approvals', projectId],
    queryFn: async () => (await api.get(`/approvals/${projectId}`)).data,
  });

  const latestApproval = approvals[0];
  const isAlreadyApproved =
    project?.status === 'APPROVED' ||
    project?.status === 'IN_DEVELOPMENT' ||
    project?.status === 'FINAL_REVIEW' ||
    project?.status === 'COMPLETED' ||
    latestApproval?.status === 'approved';

  const createLink = useMutation({
    mutationFn: async () =>
      (await api.post(`/approvals/${projectId}`, { reviewer_name: reviewerName, reviewer_email: reviewerEmail })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approvals', projectId] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      showToast('Brief sent for client approval!', 'success');
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Generate a brief first.', 'error'),
  });

  const clientDecisionMutation = useMutation({
    mutationFn: async (status: 'approved' | 'changes_requested' | 'rejected') =>
      (
        await api.post(`/approvals/${projectId}/client-decision`, {
          status,
          reviewer_name: user?.full_name || 'Client',
          reviewer_email: user?.email || '',
          decision_note: decisionNote,
        })
      ).data,
    onSuccess: async (_, status) => {
      setDecisionError('');
      setDecisionNote('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['approvals', projectId] }),
        queryClient.invalidateQueries({ queryKey: ['project', projectId] }),
        queryClient.invalidateQueries({ queryKey: ['projects'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] }),
      ]);
      if (status === 'approved') {
        showToast('Project Brief Approved Successfully!', 'success');
        navigate(`/client/projects/${projectId}/progress`, { replace: true });
      } else {
        showToast(`Project brief marked as ${status.replace('_', ' ')}.`, 'info');
      }
    },
    onError: (err: any) => {
      const msg = err.response?.data?.detail || 'Could not record approval decision. Please try again.';
      setDecisionError(msg);
      showToast(msg, 'error');
    },
  });

  const copyLink = (token: string) => {
    const url = `${window.location.origin}/review/${token}`;
    navigator.clipboard.writeText(url);
    showToast('Review link copied to clipboard!', 'success');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Client Review & Approval</h1>
        <p className="text-sm text-mutedOlive">
          {isDeveloper
            ? 'Send the brief for client sign-off and track approval history.'
            : 'Review the project brief and approve or request revisions before development begins.'}
        </p>
      </div>

      {isDeveloper ? (
        <div className="br-card p-6 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="br-label">Reviewer Name</label>
            <input
              type="text"
              className="br-input"
              placeholder="Jane Client"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
            />
          </div>
          <div>
            <label className="br-label">Reviewer Email</label>
            <input
              type="email"
              className="br-input"
              placeholder="jane@client.com"
              value={reviewerEmail}
              onChange={(e) => setReviewerEmail(e.target.value)}
            />
          </div>
          <button onClick={() => createLink.mutate()} disabled={createLink.isPending} className="br-btn-primary">
            <Share2 className="w-4 h-4" /> Send for Client Approval
          </button>
        </div>
      ) : isAlreadyApproved ? (
        <div className="br-card p-6 space-y-3 border-l-4 border-l-emeraldAccent">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emeraldAccent" />
              <h2 className="text-base font-bold">Project Brief Approved</h2>
            </div>
            <span className="px-3 py-1 rounded-full bg-softLime text-charcoal text-xs font-semibold uppercase">
              Approved
            </span>
          </div>
          <p className="text-sm text-mutedOlive">
            {latestApproval?.decided_at
              ? `Approved on ${new Date(latestApproval.decided_at).toLocaleString()} by ${latestApproval.reviewer_name}.`
              : 'This project brief has already been approved.'}
          </p>
          <Link to={`/client/projects/${projectId}/progress`} className="br-btn-primary inline-flex text-xs">
            View Project Progress
          </Link>
        </div>
      ) : (
        <div className="br-card p-6 space-y-4">
          <h2 className="text-base font-bold">Your Approval Decision</h2>
          {decisionError && (
            <div className="p-3 rounded-lg bg-[#FDF3EC] border border-mutedOrange/50 text-xs text-charcoal">
              {decisionError}
            </div>
          )}
          <textarea
            rows={2}
            className="br-input"
            placeholder="Add approval notes or requested revisions..."
            value={decisionNote}
            onChange={(e) => setDecisionNote(e.target.value)}
          />
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => clientDecisionMutation.mutate('approved')}
              disabled={clientDecisionMutation.isPending}
              className="br-btn-primary"
            >
              <CheckCircle2 className="w-4 h-4" />
              {clientDecisionMutation.isPending ? 'Approving...' : 'Approve Project Brief'}
            </button>
            <button
              onClick={() => clientDecisionMutation.mutate('changes_requested')}
              disabled={clientDecisionMutation.isPending}
              className="br-btn-accent"
            >
              <Clock className="w-4 h-4" /> Request Revisions
            </button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="br-card h-32 animate-pulse" />
      ) : (
        <div className="space-y-4">
          {approvals.map((a: any) => (
            <div key={a.id} className="br-card p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="px-2.5 py-0.5 rounded-full bg-softLime text-charcoal text-xs font-semibold uppercase">
                    {a.status.replace('_', ' ')}
                  </span>
                  <span className="ml-2 text-xs text-mutedOlive">Brief v{a.brief_version}</span>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => copyLink(a.share_token)} className="br-btn-secondary text-xs">
                    <Copy className="w-3.5 h-3.5" /> Copy Link
                  </button>
                  <Link to={`/review/${a.share_token}`} className="br-btn-primary text-xs">
                    Open Review Page
                  </Link>
                </div>
              </div>
              {a.decision_note && (
                <p className="text-sm bg-ivory dark:bg-[#222721] p-3 rounded-lg">
                  <strong>Decision Note ({a.reviewer_name}):</strong> {a.decision_note}
                </p>
              )}
              {a.comments?.length > 0 && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-semibold uppercase text-mutedOlive">Client Comments</p>
                  {a.comments.map((c: any) => (
                    <div key={c.id} className="text-sm p-2.5 rounded bg-ivory dark:bg-[#222721]">
                      <strong>{c.author_name}:</strong> {c.comment_text}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const PublicClientReviewPage: React.FC = () => {
  const { shareToken } = useParams<{ shareToken: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [reviewerName, setReviewerName] = useState('');
  const [commentText, setCommentText] = useState('');
  const [decisionNote, setDecisionNote] = useState('');
  const [decisionError, setDecisionError] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-review', shareToken],
    queryFn: async () => (await api.get(`/approvals/public/${shareToken}`)).data,
  });

  const commentMutation = useMutation({
    mutationFn: async () =>
      api.post(`/approvals/public/${shareToken}/comments`, {
        author_name: reviewerName || 'Client Reviewer',
        comment_text: commentText,
      }),
    onSuccess: () => {
      setCommentText('');
      queryClient.invalidateQueries({ queryKey: ['public-review', shareToken] });
      showToast('Comment posted.', 'success');
    },
  });

  const decisionMutation = useMutation({
    mutationFn: async (status: string) =>
      api.post(`/approvals/public/${shareToken}/decision`, {
        status,
        reviewer_name: reviewerName || user?.full_name || 'Client Reviewer',
        decision_note: decisionNote,
      }),
    onSuccess: async (_, status) => {
      setDecisionError('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['public-review', shareToken] }),
        queryClient.invalidateQueries({ queryKey: ['approvals'] }),
        queryClient.invalidateQueries({ queryKey: ['projects'] }),
      ]);
      if (status === 'approved') {
        showToast('Project Brief Approved Successfully!', 'success');
        const pId = data?.project?.id;
        if (pId && user?.role === 'client') {
          navigate(`/client/projects/${pId}/progress`, { replace: true });
        } else if (pId && user) {
          navigate(`/app/projects/${pId}/planning`, { replace: true });
        }
      } else {
        showToast(`Brief marked as ${status.replace('_', ' ')}.`, 'info');
      }
    },
    onError: (err: any) => {
      const msg = err.response?.data?.detail || 'Approval failed. Please try again.';
      setDecisionError(msg);
      showToast(msg, 'error');
    },
  });

  if (isLoading) return <div className="max-w-4xl mx-auto p-8 animate-pulse">Loading brief...</div>;
  if (isError || !data) return <div className="max-w-4xl mx-auto p-8">Review link not found or expired.</div>;

  const { project, brief, approval, comments } = data;

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-6">
      <div className="br-card p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase text-emeraldAccent">Client Review Portal</p>
            <h1 className="text-2xl sm:text-3xl font-bold">{project.title}</h1>
          </div>
          <span className="px-3 py-1 rounded-full bg-softLime text-charcoal text-xs font-semibold uppercase">
            {approval.status.replace('_', ' ')} • v{approval.brief_version}
          </span>
        </div>
        <p className="text-sm text-mutedOlive">{brief.executive_summary}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div>
            <h3 className="font-semibold text-sm mb-2">Functional Requirements</h3>
            <ul className="list-disc pl-5 text-sm space-y-1">
              {(brief.functional_requirements || []).map((r: string, i: number) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-semibold text-sm mb-2">Deliverables</h3>
            <ul className="list-disc pl-5 text-sm space-y-1">
              {(brief.deliverables || []).map((d: string, i: number) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="br-card p-6 space-y-4">
        <h2 className="text-lg font-semibold">Reviewer Sign-Off & Comments</h2>
        {decisionError && (
          <div className="p-3 rounded-lg bg-[#FDF3EC] border border-mutedOrange/50 text-xs text-charcoal">
            {decisionError}
          </div>
        )}
        {approval.status === 'approved' ? (
          <div className="p-4 rounded-lg bg-softLime/50 space-y-2">
            <p className="font-bold text-sm text-charcoal flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emeraldAccent" /> Project Brief Approved
            </p>
            <p className="text-xs text-mutedOlive">
              Approved by {approval.reviewer_name} {approval.decided_at ? `on ${new Date(approval.decided_at).toLocaleString()}` : ''}.
            </p>
            {user && (
              <Link
                to={user.role === 'client' ? `/client/projects/${project.id}/progress` : `/app/projects/${project.id}/planning`}
                className="br-btn-primary text-xs inline-flex mt-1"
              >
                {user.role === 'client' ? 'Go to Project Progress' : 'Go to Project Planning'}
              </Link>
            )}
          </div>
        ) : (
          <>
            <input
              type="text"
              className="br-input"
              placeholder="Your full name *"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
            />
            <div className="flex gap-2">
              <input
                type="text"
                className="br-input flex-1"
                placeholder="Add a comment or question on this brief..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
              />
              <button
                disabled={!commentText.trim() || commentMutation.isPending}
                onClick={() => commentMutation.mutate()}
                className="br-btn-secondary"
              >
                <MessageSquare className="w-4 h-4" /> Comment
              </button>
            </div>

            <textarea
              rows={2}
              className="br-input"
              placeholder="Decision note (optional)"
              value={decisionNote}
              onChange={(e) => setDecisionNote(e.target.value)}
            />

            <div className="flex flex-wrap gap-3">
              <button
                disabled={!reviewerName.trim() || decisionMutation.isPending}
                onClick={() => decisionMutation.mutate('approved')}
                className="br-btn-primary"
              >
                <CheckCircle2 className="w-4 h-4" />
                {decisionMutation.isPending ? 'Approving...' : 'Approve Project Brief'}
              </button>
              <button
                disabled={!reviewerName.trim() || decisionMutation.isPending}
                onClick={() => decisionMutation.mutate('changes_requested')}
                className="br-btn-accent"
              >
                <Clock className="w-4 h-4" /> Request Changes
              </button>
            </div>
          </>
        )}

        {comments.length > 0 && (
          <div className="pt-4 border-t border-warmBorder space-y-2">
            {comments.map((c: any) => (
              <div key={c.id} className="p-3 rounded-lg bg-ivory dark:bg-[#222721] text-sm">
                <strong>{c.author_name}:</strong> {c.comment_text}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
