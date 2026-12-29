import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Upload, Sparkles, Save, Mic, FileText, ArrowRight } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { DemoModeBanner } from '../../components/DemoModeBanner';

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

  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: async () => (await api.get(`/projects/${projectId}`)).data,
  });

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['project-requests', projectId],
    queryFn: async () => (await api.get(`/analysis/${projectId}/requests`)).data,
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
      queryClient.invalidateQueries({ queryKey: ['questions', projectId] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      showToast(`AI Analysis complete (${res.requirements_created} requirements extracted).`, 'success');
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Analysis failed.', 'error'),
  });

  const latestCompleted = requests.find((r: any) => r.analysis_status === 'completed');
  const summary = latestCompleted?.analysis_summary || {};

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
    ['Constraints', summary.constraints || []],
    ['Dependencies', summary.dependencies || []],
    ['Technical Expectations', summary.technical_expectations || []],
    ['Security Needs', summary.security_needs || []],
    ['Deliverables', summary.deliverables || []],
    ['Missing Areas Flagged', summary.missing_areas || []],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">AI Requirement Analysis</h1>
          <p className="text-sm text-mutedOlive">Structured Pydantic-validated breakdown of the client request.</p>
        </div>
        <div className="flex gap-2">
          <Link to={`/app/projects/${projectId}/classification`} className="br-btn-primary">
            Review Classification <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      <DemoModeBanner mode={latestCompleted.ai_mode} />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {sections.map(([title, items]) => (
          <div key={title} className="br-card p-5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-emeraldAccent mb-3">{title}</h3>
            {items.length === 0 ? (
              <p className="text-xs text-mutedOlive">None identified.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {items.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emeraldAccent mt-2 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
