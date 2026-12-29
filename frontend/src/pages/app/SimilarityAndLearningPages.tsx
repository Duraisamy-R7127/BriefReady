import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CopyCheck, CheckCircle2, GraduationCap, Sparkles, Send } from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { DemoModeBanner } from '../../components/DemoModeBanner';

export const SimilarityCheckerPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: results = [], isLoading } = useQuery({
    queryKey: ['similarity', projectId],
    queryFn: async () => (await api.get(`/similarity/${projectId}`)).data,
  });

  const scanMutation = useMutation({
    mutationFn: async () => (await api.post(`/similarity/${projectId}/scan`)).data,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['similarity', projectId] });
      showToast(`Similarity scan complete: ${res.matches_found} potential overlaps flagged.`, 'info');
    },
  });

  const reviewMutation = useMutation({
    mutationFn: async (id: string) => api.patch(`/similarity/${projectId}/${id}/review`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['similarity', projectId] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">AI Requirement Similarity Checker</h1>
          <p className="text-sm text-mutedOlive">
            Detect duplicate, overlapping, or conflicting requirements using embeddings. Nothing is auto-deleted.
          </p>
        </div>
        <button onClick={() => scanMutation.mutate()} disabled={scanMutation.isPending} className="br-btn-primary">
          <CopyCheck className="w-4 h-4" />
          {scanMutation.isPending ? 'Scanning...' : 'Run Similarity Scan'}
        </button>
      </div>

      {isLoading ? (
        <div className="br-card h-40 animate-pulse" />
      ) : results.length === 0 ? (
        <div className="br-card p-8 text-center text-sm text-mutedOlive">
          No duplicate or overlapping requirements flagged yet. Click "Run Similarity Scan" to analyze.
        </div>
      ) : (
        <div className="space-y-4">
          {results.map((r: any) => (
            <div key={r.id} className="br-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded bg-[#FDF3EC] text-mutedOrange text-xs font-semibold uppercase">
                    {r.match_type.replace('_', ' ')}
                  </span>
                  <span className="text-sm font-bold text-emeraldAccent">
                    {(r.similarity_score * 100).toFixed(1)}% match
                  </span>
                </div>
                {!r.reviewed ? (
                  <button onClick={() => reviewMutation.mutate(r.id)} className="br-btn-secondary text-xs">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Mark Reviewed
                  </button>
                ) : (
                  <span className="text-xs text-emeraldAccent font-semibold">Reviewed</span>
                )}
              </div>
              <p className="text-xs text-mutedOlive">{r.explanation}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div className="p-3 rounded-lg bg-ivory dark:bg-[#222721]">
                  <p className="font-semibold">{r.requirement_a?.title}</p>
                  <p className="text-xs text-mutedOlive mt-1">{r.requirement_a?.description}</p>
                </div>
                <div className="p-3 rounded-lg bg-ivory dark:bg-[#222721]">
                  <p className="font-semibold">{r.requirement_b?.title}</p>
                  <p className="text-xs text-mutedOlive mt-1">{r.requirement_b?.description}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const LearningGuidePage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [skillLevel, setSkillLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [doubtText, setDoubtText] = useState('');
  const [doubtAnswer, setDoubtAnswer] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['learning-guide', projectId],
    queryFn: async () => (await api.get(`/learning/${projectId}`)).data,
  });

  const generateMutation = useMutation({
    mutationFn: async () => (await api.post(`/learning/${projectId}/generate`, { skill_level: skillLevel })).data,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['learning-guide', projectId] });
      showToast(`12-step project learning guide generated (${res.ai_mode} mode).`, 'success');
    },
  });

  const progressMutation = useMutation({
    mutationFn: async ({ stepIndex, completed }: { stepIndex: number; completed: boolean }) =>
      api.post(`/learning/${projectId}/progress`, { step_index: stepIndex, completed }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['learning-guide', projectId] }),
  });

  const doubtMutation = useMutation({
    mutationFn: async () =>
      (await api.post(`/learning/${projectId}/doubt`, { question: doubtText, step_title: roadmap?.title || '' })).data,
    onSuccess: (res) => setDoubtAnswer(res.answer),
  });

  const roadmap = data?.roadmap;
  const progressMap: Record<number, boolean> = {};
  (data?.progress || []).forEach((p: any) => {
    progressMap[p.step_index] = p.completed;
  });

  const steps = roadmap?.steps || [];
  const completedCount = steps.filter((_: any, idx: number) => progressMap[idx]).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">AI Project Learning Guide</h1>
          <p className="text-sm text-mutedOlive">
            A practical 12-step build roadmap generated specifically from this project's requirements.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            className="br-input w-36"
            value={skillLevel}
            onChange={(e) => setSkillLevel(e.target.value as any)}
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
          <button onClick={() => generateMutation.mutate()} disabled={generateMutation.isPending} className="br-btn-primary">
            <Sparkles className="w-4 h-4" />
            {generateMutation.isPending ? 'Generating...' : roadmap ? 'Regenerate Guide' : 'Generate Guide'}
          </button>
        </div>
      </div>

      {roadmap && <DemoModeBanner mode={roadmap.ai_mode} />}

      {isLoading ? (
        <div className="br-card h-48 animate-pulse" />
      ) : !roadmap ? (
        <div className="br-card p-10 text-center space-y-3">
          <GraduationCap className="w-10 h-10 text-emeraldAccent mx-auto" />
          <h2 className="text-xl font-bold">Generate Your Project-Specific Learning Roadmap</h2>
          <p className="text-sm text-mutedOlive max-w-md mx-auto">
            Get beginner-friendly explanations, terminal commands, folder structures, code examples, and an AI doubt assistant.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-4">
            <div className="br-card p-4 flex items-center justify-between">
              <span className="text-sm font-semibold">{roadmap.title}</span>
              <span className="text-xs font-bold text-emeraldAccent">
                {completedCount} / {steps.length} Steps Completed
              </span>
            </div>

            {steps.map((step: any, idx: number) => {
              const done = !!progressMap[idx];
              return (
                <div key={idx} className="br-card p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-xs font-bold text-emeraldAccent">STEP {step.step_number || idx + 1}</span>
                      <h3 className="text-lg font-bold">{step.title}</h3>
                    </div>
                    <button
                      onClick={() => progressMutation.mutate({ stepIndex: idx, completed: !done })}
                      className={done ? 'br-btn-primary text-xs' : 'br-btn-secondary text-xs'}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> {done ? 'Completed' : 'Mark Complete'}
                    </button>
                  </div>
                  <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">{step.explanation}</p>
                  {step.commands?.length > 0 && (
                    <pre className="p-3 rounded-lg bg-charcoal text-softLime text-xs overflow-x-auto">
                      {step.commands.join('\n')}
                    </pre>
                  )}
                  {step.code_example && (
                    <pre className="p-3 rounded-lg bg-ivory dark:bg-[#222721] text-xs overflow-x-auto border border-warmBorder dark:border-[#3A4238]">
                      {step.code_example}
                    </pre>
                  )}
                  {step.troubleshooting && (
                    <p className="text-xs text-mutedOlive">
                      <strong>Troubleshooting:</strong> {step.troubleshooting}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-4">
            <div className="br-card p-5 space-y-3 sticky top-20">
              <h3 className="font-bold text-base">AI Doubt Assistant</h3>
              <p className="text-xs text-mutedOlive">Ask any implementation question about this project.</p>
              <textarea
                rows={3}
                className="br-input text-xs"
                placeholder="e.g., How should I structure the FastAPI auth middleware?"
                value={doubtText}
                onChange={(e) => setDoubtText(e.target.value)}
              />
              <button
                disabled={doubtText.trim().length < 4 || doubtMutation.isPending}
                onClick={() => doubtMutation.mutate()}
                className="br-btn-primary w-full text-xs"
              >
                <Send className="w-3.5 h-3.5" /> {doubtMutation.isPending ? 'Thinking...' : 'Ask Mentor'}
              </button>
              {doubtAnswer && (
                <div className="p-3.5 rounded-lg bg-ivory dark:bg-[#222721] text-xs whitespace-pre-wrap">
                  {doubtAnswer}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
