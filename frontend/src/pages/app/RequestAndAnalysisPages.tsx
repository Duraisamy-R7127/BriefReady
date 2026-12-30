import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Upload, Sparkles, Save, Mic, FileText, ArrowRight, Copy, CheckCircle2, Edit3, ShieldCheck, AlertTriangle } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { DemoModeBanner } from '../../components/DemoModeBanner';
import { ReadinessMeter } from '../../components/ReadinessMeter';
import { RequirementItem } from '../../types';

export const ProjectRequestPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [rawText, setRawText] = useState('');
  const [objectives, setObjectives] = useState('');
  const [files, setFiles] = useState<File[]>([]);

  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: async () => (await api.get(`/projects/${projectId}`)).data,
  });

  const { data: requests = [] } = useQuery({
    queryKey: ['project-requests', projectId],
    queryFn: async () => (await api.get(`/analysis/${projectId}/requests`)).data,
  });

  const submitMutation = useMutation({
    mutationFn: async (runAnalysis: boolean) => {
      const formData = new FormData();
      formData.append('raw_text', rawText);
      formData.append('objectives', objectives);
      formData.append('source_type', files.length > 0 ? 'mixed' : 'text');
      formData.append('run_analysis', String(runAnalysis));
      files.forEach((f) => formData.append('files', f));
      return (
        await api.post(`/analysis/${projectId}/submit`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      ).data;
    },
    onSuccess: (res, runAnalysis) => {
      queryClient.invalidateQueries({ queryKey: ['project-requests', projectId] });
      queryClient.invalidateQueries({ queryKey: ['requirements', projectId] });
      queryClient.invalidateQueries({ queryKey: ['questions', projectId] });
      if (runAnalysis) {
        showToast(
          `Extracted ${res.requirements_created} requirements and ${res.questions_created} questions (${res.ai_mode} mode).`,
          'success'
        );
        navigate(`/app/projects/${projectId}/analysis`);
      } else {
        showToast('Draft saved to project history.', 'info');
      }
    },
    onError: (err: any) => {
      showToast(err.response?.data?.detail || 'Submission failed.', 'error');
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    const oversized = selected.find((f) => f.size > 10 * 1024 * 1024);
    if (oversized) {
      showToast(`File "${oversized.name}" exceeds the 10 MB limit.`, 'error');
      return;
    }
    setFiles(selected);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{project?.title || 'Project'} — Request Input</h1>
          <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">
            Paste client emails, notes, or upload PDF/DOCX/TXT specs to run structured AI analysis.
          </p>
        </div>
        <Link to={`/app/projects/${projectId}/voice`} className="br-btn-secondary">
          <Mic className="w-4 h-4 text-emeraldAccent" /> Use Voice Input
        </Link>
      </div>

      <DemoModeBanner />

      <div className="br-card p-6 space-y-5">
        <div>
          <label className="br-label">Project Objectives</label>
          <textarea
            rows={2}
            className="br-input"
            placeholder="What business outcomes is the client aiming to achieve?"
            value={objectives}
            onChange={(e) => setObjectives(e.target.value)}
          />
        </div>

        <div>
          <label className="br-label">Client Requirement / Project Idea *</label>
          <textarea
            rows={8}
            className="br-input"
            placeholder="Paste the client's project description, feature list, constraints, or meeting notes..."
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
          />
        </div>

        <div>
          <label className="br-label">Supporting Documents (PDF, DOCX, TXT, MD — max 10 MB each)</label>
          <label className="flex items-center justify-center gap-3 border-2 border-dashed border-warmBorder dark:border-[#3A4238] rounded-xl p-6 cursor-pointer hover:border-emeraldAccent transition-colors">
            <Upload className="w-5 h-5 text-emeraldAccent" />
            <span className="text-sm text-mutedOlive">
              {files.length > 0 ? files.map((f) => f.name).join(', ') : 'Click to attach PDF, DOCX, or TXT files'}
            </span>
            <input type="file" multiple accept=".pdf,.docx,.txt,.md" className="hidden" onChange={handleFileChange} />
          </label>
        </div>

        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            disabled={rawText.trim().length < 10 || submitMutation.isPending}
            onClick={() => submitMutation.mutate(false)}
            className="br-btn-secondary"
          >
            <Save className="w-4 h-4" /> Save Draft
          </button>
          <button
            type="button"
            disabled={rawText.trim().length < 10 || submitMutation.isPending}
            onClick={() => submitMutation.mutate(true)}
            className="br-btn-primary"
          >
            <Sparkles className="w-4 h-4" />
            {submitMutation.isPending ? 'Analyzing...' : 'Submit for AI Analysis'}
          </button>
        </div>
      </div>

      {requests.length > 0 && (
        <div className="br-card p-6 space-y-3">
          <h2 className="text-lg font-semibold">Previous Submissions</h2>
          {requests.map((r: any) => (
            <div key={r.id} className="p-4 rounded-lg bg-ivory dark:bg-[#222721] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-mutedOlive mb-1">
                  <FileText className="w-3.5 h-3.5" />
                  <span className="capitalize">{r.analysis_status}</span>
                  <span>• {r.ai_mode} mode</span>
                  <span>• {new Date(r.created_at).toLocaleString()}</span>
                </div>
                <p className="text-sm truncate">{r.raw_text}</p>
              </div>
              <Link to={`/app/projects/${projectId}/analysis`} className="br-btn-secondary shrink-0 text-xs">
                View Analysis <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const AIAnalysisPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { user } = useAuth();
  const isDeveloper = user?.role === 'developer' || user?.role === 'owner' || user?.role === 'admin';
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: async () => (await api.get(`/projects/${projectId}`)).data,
  });

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['project-requests', projectId],
    queryFn: async () => (await api.get(`/analysis/${projectId}/requests`)).data,
  });

  const { data: requirements = [] } = useQuery<RequirementItem[]>({
    queryKey: ['requirements', projectId],
    queryFn: async () => (await api.get(`/requirements/${projectId}`)).data,
  });

  const updateReqMutation = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Record<string, any> }) =>
      api.patch(`/requirements/${projectId}/${id}`, patch),
    onSuccess: () => {
      setEditingId(null);
      queryClient.invalidateQueries({ queryKey: ['requirements', projectId] });
      queryClient.invalidateQueries({ queryKey: ['readiness', projectId] });
      showToast('Requirement updated.', 'success');
    },
  });

  const runAnalysisMutation = useMutation({
    mutationFn: async () => {
      const pending = requests[0];
      const fd = new FormData();
      fd.append('raw_text', pending?.raw_text || project?.description || 'Client project request');
      fd.append('objectives', pending?.objectives || '');
      fd.append('source_type', 'text');
      fd.append('run_analysis', 'true');
      return (
        await api.post(`/analysis/${projectId}/submit`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      ).data;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['project-requests', projectId] });
      queryClient.invalidateQueries({ queryKey: ['requirements', projectId] });
      queryClient.invalidateQueries({ queryKey: ['readiness', projectId] });
      queryClient.invalidateQueries({ queryKey: ['questions', projectId] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      showToast(`AI Analysis complete (${res.requirements_created} requirements extracted).`, 'success');
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Analysis failed.', 'error'),
  });

  const latestCompleted = requests.find((r: any) => r.analysis_status === 'completed');
  const summary = latestCompleted?.analysis_summary || {};
  const originalText: string = latestCompleted?.raw_text || requests[0]?.raw_text || project?.description || '';

  const renderHighlightedOriginal = (text: string) => {
    const quotes = requirements
      .map((r) => r.original_quote?.trim())
      .filter((q): q is string => !!q && q.length >= 4 && text.toLowerCase().includes(q.toLowerCase()));
    if (quotes.length === 0) return <p className="whitespace-pre-wrap text-sm leading-relaxed">{text}</p>;

    const escaped = quotes.map((q) => q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
    const parts = text.split(regex);
    return (
      <p className="whitespace-pre-wrap text-sm leading-relaxed">
        {parts.map((part, idx) => {
          const isMatch = quotes.some((q) => q.toLowerCase() === part.toLowerCase());
          return isMatch ? (
            <mark key={idx} className="bg-softLime/80 text-charcoal px-1 rounded font-medium">
              {part}
            </mark>
          ) : (
            <React.Fragment key={idx}>{part}</React.Fragment>
          );
        })}
      </p>
    );
  };

  const copyOriginal = () => {
    navigator.clipboard.writeText(originalText);
    showToast('Original client request copied!', 'success');
  };

  const copyAnalysis = () => {
    const text = requirements
      .map(
        (r) =>
          `[${r.classification.toUpperCase()}] ${r.title}\nDescription: ${r.description}\nQuote: ${
            r.original_quote || 'None'
          }`
      )
      .join('\n\n');
    navigator.clipboard.writeText(text);
    showToast('AI Requirement Analysis copied!', 'success');
  };

  if (isLoading) return <div className="br-card p-8 animate-pulse h-48" />;

  if (!latestCompleted) {
    return (
      <div className="br-card p-8 text-center space-y-4">
        <h2 className="text-xl font-bold">
          {isDeveloper ? 'Ready to Analyze Client Request' : 'Awaiting Developer Analysis'}
        </h2>
        <p className="text-sm text-mutedOlive max-w-md mx-auto">
          {isDeveloper
            ? 'Run structured AI Requirement Analysis on the client’s submitted project idea.'
            : 'Once an assigned developer runs AI requirement analysis on your project, the summary will appear here.'}
        </p>
        {isDeveloper && (
          <button
            onClick={() => runAnalysisMutation.mutate()}
            disabled={runAnalysisMutation.isPending}
            className="br-btn-primary inline-flex"
          >
            <Sparkles className="w-4 h-4" />
            {runAnalysisMutation.isPending ? 'Analyzing...' : 'Run AI Requirement Analysis'}
          </button>
        )}
      </div>
    );
  }

  const sections: Array<[string, string[]]> = [
    ['Objectives', summary.objectives || []],
    ['User Roles', summary.user_roles || []],
    ['Modules', summary.modules || []],
    ['Technical Expectations', summary.technical_expectations || []],
    ['Security Needs', summary.security_needs || []],
    ['Deliverables', summary.deliverables || []],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Side-by-Side Requirement Review</h1>
          <p className="text-sm text-mutedOlive">
            Verify every AI-extracted requirement against the exact original client request.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={copyAnalysis} className="br-btn-secondary text-xs">
            <Copy className="w-3.5 h-3.5" /> Copy Analysis
          </button>
          {isDeveloper ? (
            <Link to={`/app/projects/${projectId}/questions`} className="br-btn-primary text-xs">
              <ShieldCheck className="w-3.5 h-3.5" /> Approve Analysis & Questions
            </Link>
          ) : (
            <Link to={`/app/projects/${projectId}/questions`} className="br-btn-primary text-xs">
              Answer Questions <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      <DemoModeBanner mode={latestCompleted.ai_mode} />

      {projectId && <ReadinessMeter projectId={projectId} />}

      {/* Two-column Side-by-Side Desktop Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT PANEL: Original Client Request */}
        <div className="lg:col-span-5 br-card p-6 space-y-4 lg:sticky lg:top-20">
          <div className="flex items-center justify-between border-b border-warmBorder dark:border-[#3A4238] pb-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emeraldAccent">
                Left Panel • Source of Truth
              </span>
              <h2 className="text-lg font-bold">Original Client Request</h2>
            </div>
            <button onClick={copyOriginal} className="br-btn-secondary text-xs px-2.5 py-1.5">
              <Copy className="w-3.5 h-3.5" /> Copy
            </button>
          </div>
          <div className="p-4 rounded-lg bg-ivory dark:bg-[#222721] max-h-[520px] overflow-y-auto">
            {renderHighlightedOriginal(originalText)}
          </div>
          <p className="text-[11px] text-mutedOlive">
            Highlighted text marks verbatim quotes verified against AI-extracted requirements.
          </p>
        </div>

        {/* RIGHT PANEL: AI Requirement Analysis */}
        <div className="lg:col-span-7 space-y-4">
          <div className="br-card p-5 space-y-3">
            <h2 className="text-lg font-bold">
              Evidence-Verified Requirements ({requirements.length})
            </h2>
            <div className="space-y-3">
              {requirements.map((req) => (
                <div key={req.id} className="p-4 rounded-xl border border-warmBorder dark:border-[#3A4238] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                          req.classification === 'confirmed'
                            ? 'bg-softLime text-charcoal'
                            : req.classification === 'unclear'
                            ? 'bg-[#FDF3EC] text-mutedOrange'
                            : 'bg-ivory text-mutedOlive'
                        }`}
                      >
                        {req.classification}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-ivory dark:bg-[#222721] text-[11px] font-semibold">
                        {req.verification_status === 'verified' ? (
                          <span className="text-emeraldAccent inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Verified Quote
                          </span>
                        ) : req.verification_status === 'human_confirmed' ? (
                          <span className="text-emeraldAccent">Human Confirmed</span>
                        ) : (
                          <span className="text-mutedOrange inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> Unsupported / No Quote
                          </span>
                        )}
                      </span>
                      {typeof req.confidence_score === 'number' && req.confidence_score > 0 && (
                        <span className="text-[11px] text-mutedOlive">
                          Confidence: {Math.round(req.confidence_score * 100)}%
                        </span>
                      )}
                    </div>

                    {isDeveloper && editingId !== req.id && (
                      <button
                        onClick={() => {
                          setEditingId(req.id);
                          setEditTitle(req.title);
                          setEditDesc(req.description);
                        }}
                        className="text-xs text-emeraldAccent hover:underline inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" /> Edit
                      </button>
                    )}
                  </div>

                  {editingId === req.id ? (
                    <div className="space-y-2 pt-1">
                      <input className="br-input text-sm" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                      <textarea rows={2} className="br-input text-xs" value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
                      <div className="flex gap-2">
                        <button
                          onClick={() =>
                            updateReqMutation.mutate({
                              id: req.id,
                              patch: { title: editTitle, description: editDesc, change_reason: 'Edited in Side-by-Side Review' },
                            })
                          }
                          className="br-btn-primary text-xs px-3 py-1.5"
                        >
                          Save
                        </button>
                        <button onClick={() => setEditingId(null)} className="br-btn-secondary text-xs px-3 py-1.5">
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <h3 className="font-semibold text-sm">{req.title}</h3>
                      <p className="text-xs text-mutedOlive dark:text-[#A5AA9E]">{req.description}</p>
                    </>
                  )}

                  {req.original_quote ? (
                    <div className="text-xs bg-softLime/35 dark:bg-emeraldAccent/15 px-3 py-2 rounded-lg border-l-2 border-emeraldAccent">
                      <strong>Evidence Quote:</strong> “{req.original_quote}”
                    </div>
                  ) : (
                    <div className="text-xs bg-ivory dark:bg-[#222721] px-3 py-2 rounded-lg text-mutedOlive">
                      <strong>Evidence:</strong> No supporting quote in original request.
                    </div>
                  )}

                  {req.ai_rationale && (
                    <p className="text-[11px] text-mutedOlive italic">Explanation: {req.ai_rationale}</p>
                  )}

                  {isDeveloper && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(['confirmed', 'unclear', 'missing'] as const).map((cls) => (
                        <button
                          key={cls}
                          onClick={() =>
                            updateReqMutation.mutate({
                              id: req.id,
                              patch: { classification: cls, change_reason: `Changed to ${cls} in review` },
                            })
                          }
                          className={`px-2.5 py-1 rounded text-[11px] font-medium capitalize border ${
                            req.classification === cls
                              ? 'bg-emeraldAccent text-white border-emeraldAccent'
                              : 'border-warmBorder text-mutedOlive hover:text-charcoal'
                          }`}
                        >
                          {cls}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {sections.map(([title, items]) => (
              <div key={title} className="br-card p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emeraldAccent mb-2">{title}</h3>
                {items.length === 0 ? (
                  <p className="text-xs text-mutedOlive">None identified.</p>
                ) : (
                  <ul className="space-y-1 text-xs">
                    {items.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emeraldAccent mt-1.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
