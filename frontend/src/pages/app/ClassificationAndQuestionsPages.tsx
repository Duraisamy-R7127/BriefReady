import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  HelpCircle,
  AlertTriangle,
  XCircle,
  Plus,
  Trash2,
  RefreshCw,
  MessageSquare,
  ArrowRight,
  Copy,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { ClarificationQuestion, RequirementItem } from '../../types';
import { useToast } from '../../contexts/ToastContext';

export const ClassificationPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [filter, setFilter] = useState('all');
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const { data: requirements = [], isLoading } = useQuery<RequirementItem[]>({
    queryKey: ['requirements', projectId],
    queryFn: async () => (await api.get(`/requirements/${projectId}`)).data,
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, classification }: { id: string; classification: string }) =>
      api.patch(`/requirements/${projectId}/${id}`, { classification }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['requirements', projectId] });
      showToast('Requirement classification updated.', 'success');
    },
  });

  const addMutation = useMutation({
    mutationFn: async () =>
      api.post(`/requirements/${projectId}`, {
        title: newTitle,
        description: newDesc,
        classification: 'confirmed',
        priority: 'medium',
      }),
    onSuccess: () => {
      setNewTitle('');
      setNewDesc('');
      queryClient.invalidateQueries({ queryKey: ['requirements', projectId] });
      showToast('Requirement added.', 'success');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/requirements/${projectId}/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['requirements', projectId] });
      showToast('Requirement removed.', 'info');
    },
  });

  const counts = {
    confirmed: requirements.filter((r) => r.classification === 'confirmed').length,
    unclear: requirements.filter((r) => r.classification === 'unclear').length,
    missing: requirements.filter((r) => r.classification === 'missing').length,
    rejected: requirements.filter((r) => r.classification === 'rejected').length,
  };

  const filtered = filter === 'all' ? requirements : requirements.filter((r) => r.classification === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Requirement Classification</h1>
          <p className="text-sm text-mutedOlive">
            Verify AI-extracted requirements. Never treat unclear assumptions as confirmed facts.
          </p>
        </div>
        <Link to={`/app/projects/${projectId}/questions`} className="br-btn-primary">
          Client Questions <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { key: 'confirmed', label: 'Confirmed', count: counts.confirmed, icon: CheckCircle2, cls: 'text-emeraldAccent' },
          { key: 'unclear', label: 'Unclear', count: counts.unclear, icon: HelpCircle, cls: 'text-mutedOrange' },
          { key: 'missing', label: 'Missing', count: counts.missing, icon: AlertTriangle, cls: 'text-mutedOrange' },
          { key: 'rejected', label: 'Rejected', count: counts.rejected, icon: XCircle, cls: 'text-mutedOlive' },
        ].map((b) => {
          const Icon = b.icon;
          return (
            <button
              key={b.key}
              onClick={() => setFilter(filter === b.key ? 'all' : b.key)}
              className={`br-card p-4 text-left transition-all ${filter === b.key ? 'ring-2 ring-emeraldAccent' : ''}`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold uppercase text-mutedOlive">{b.label}</span>
                <Icon className={`w-4 h-4 ${b.cls}`} />
              </div>
              <p className="text-2xl font-bold">{b.count}</p>
            </button>
          );
        })}
      </div>

      {/* Add Manual Requirement */}
      <div className="br-card p-5 space-y-3">
        <h3 className="text-sm font-semibold">Add Confirmed Requirement Manually</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            className="br-input"
            placeholder="Requirement title"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <input
            type="text"
            className="br-input sm:col-span-2"
            placeholder="Detailed description"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
          />
        </div>
        <button
          disabled={!newTitle.trim() || !newDesc.trim() || addMutation.isPending}
          onClick={() => addMutation.mutate()}
          className="br-btn-secondary text-xs"
        >
          <Plus className="w-3.5 h-3.5" /> Add Requirement
        </button>
      </div>

      {isLoading ? (
        <div className="br-card h-40 animate-pulse" />
      ) : (
        <div className="space-y-3">
          {filtered.map((req) => (
            <div key={req.id} className="br-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-ivory dark:bg-[#222721] text-xs font-semibold uppercase">
                    {req.req_type}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-softLime/70 text-charcoal text-xs font-semibold capitalize">
                    {req.classification}
                  </span>
                  <span className="text-xs text-mutedOlive">Priority: {req.priority}</span>
                </div>
                <h4 className="font-semibold">{req.title}</h4>
                <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">{req.description}</p>
                {req.ai_rationale && (
                  <p className="text-xs text-mutedOlive italic">Note: {req.ai_rationale}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  onClick={() => updateMutation.mutate({ id: req.id, classification: 'confirmed' })}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-softLime/70 text-charcoal hover:bg-softLime"
                >
                  Confirm
                </button>
                <button
                  onClick={() => updateMutation.mutate({ id: req.id, classification: 'unclear' })}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#FDF3EC] text-charcoal hover:bg-[#F9E3D4]"
                >
                  Mark Unclear
                </button>
                <button
                  onClick={() => updateMutation.mutate({ id: req.id, classification: 'rejected' })}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-warmBorder text-mutedOlive hover:text-charcoal"
                >
                  Reject
                </button>
                <button
                  onClick={() => deleteMutation.mutate(req.id)}
                  className="p-1.5 text-mutedOlive hover:text-mutedOrange"
                  title="Delete"
                >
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

export const ClientQuestionsPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { user } = useAuth();
  const isDeveloper = user?.role === 'developer' || user?.role === 'owner' || user?.role === 'admin';
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [customQ, setCustomQ] = useState('');
  const [customPrio, setCustomPrio] = useState<'critical' | 'important' | 'optional'>('important');
  const [prioFilter, setPrioFilter] = useState<'all' | 'critical' | 'important' | 'optional'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [answerMap, setAnswerMap] = useState<Record<string, string>>({});

  const { data: questions = [], isLoading } = useQuery<ClarificationQuestion[]>({
    queryKey: ['questions', projectId],
    queryFn: async () => (await api.get(`/questions/${projectId}`)).data,
  });

  const addQ = useMutation({
    mutationFn: async () =>
      api.post(`/questions/${projectId}`, { question_text: customQ, category: 'general', priority: customPrio }),
    onSuccess: () => {
      setCustomQ('');
      queryClient.invalidateQueries({ queryKey: ['questions', projectId] });
      queryClient.invalidateQueries({ queryKey: ['readiness', projectId] });
      showToast('Custom question added.', 'success');
    },
  });

  const regenerateQ = useMutation({
    mutationFn: async () => (await api.post(`/questions/${projectId}/regenerate`)).data,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['questions', projectId] });
      queryClient.invalidateQueries({ queryKey: ['readiness', projectId] });
      showToast(`Generated ${res.created} new clarification questions.`, 'success');
    },
  });

  const submitAnswer = useMutation({
    mutationFn: async ({ qId, text }: { qId: string; text: string }) =>
      api.post(`/questions/${projectId}/${qId}/responses`, {
        responder_name: user?.full_name || 'Client',
        response_text: text,
      }),
    onSuccess: (_, vars) => {
      setAnswerMap((prev) => ({ ...prev, [vars.qId]: '' }));
      queryClient.invalidateQueries({ queryKey: ['questions', projectId] });
      queryClient.invalidateQueries({ queryKey: ['requirements', projectId] });
      queryClient.invalidateQueries({ queryKey: ['readiness', projectId] });
      showToast('Response saved & related requirement updated.', 'success');
    },
  });

  const deleteQ = useMutation({
    mutationFn: async (qId: string) => api.delete(`/questions/${projectId}/${qId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['questions', projectId] });
      queryClient.invalidateQueries({ queryKey: ['readiness', projectId] });
    },
  });

  const normalizePrio = (p: string): 'critical' | 'important' | 'optional' => {
    if (p === 'high' || p === 'critical') return 'critical';
    if (p === 'low' || p === 'optional') return 'optional';
    return 'important';
  };

  const filteredQuestions =
    prioFilter === 'all' ? questions : questions.filter((q) => normalizePrio(q.priority) === prioFilter);

  const copyQuestions = (onlySelected: boolean) => {
    const list = onlySelected ? questions.filter((q) => selectedIds.includes(q.id)) : filteredQuestions;
    if (list.length === 0) {
      showToast('No questions selected to copy.', 'info');
      return;
    }
    const text = list
      .map((q, idx) => `${idx + 1}. [${normalizePrio(q.priority).toUpperCase()}] ${q.question_text}`)
      .join('\n');
    navigator.clipboard.writeText(text);
    showToast(`Copied ${list.length} question(s) to clipboard!`, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Client Clarification Questions</h1>
          <p className="text-sm text-mutedOlive">
            {isDeveloper
              ? 'Generate and manage clarification questions for the client.'
              : 'Answer the developer’s questions so the Project Brief can be finalized.'}
          </p>
        </div>
        {isDeveloper && (
          <div className="flex gap-2">
            <button onClick={() => regenerateQ.mutate()} className="br-btn-secondary">
              <RefreshCw className="w-4 h-4" /> Regenerate
            </button>
            <Link to={`/app/projects/${projectId}/brief`} className="br-btn-primary">
              Generate Brief <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>

      {isDeveloper && (
        <div className="br-card p-5 flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            className="br-input flex-1"
            placeholder="Add a custom clarification question for the client..."
            value={customQ}
            onChange={(e) => setCustomQ(e.target.value)}
          />
          <select
            className="br-input sm:w-36"
            value={customPrio}
            onChange={(e) => setCustomPrio(e.target.value as any)}
          >
            <option value="critical">Critical</option>
            <option value="important">Important</option>
            <option value="optional">Optional</option>
          </select>
          <button
            disabled={customQ.trim().length < 5 || addQ.isPending}
            onClick={() => addQ.mutate()}
            className="br-btn-primary shrink-0"
          >
            <Plus className="w-4 h-4" /> Add Question
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'critical', 'important', 'optional'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPrioFilter(p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase ${
                prioFilter === p ? 'bg-emeraldAccent text-white' : 'br-card text-mutedOlive'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => copyQuestions(true)} className="br-btn-secondary text-xs">
            <Copy className="w-3.5 h-3.5" /> Copy Selected ({selectedIds.length})
          </button>
          <button onClick={() => copyQuestions(false)} className="br-btn-secondary text-xs">
            <Copy className="w-3.5 h-3.5" /> Copy All Questions
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="br-card h-40 animate-pulse" />
      ) : (
        <div className="space-y-4">
          {filteredQuestions.map((q) => {
            const prio = normalizePrio(q.priority);
            return (
            <div key={q.id} className="br-card p-5 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={selectedIds.includes(q.id)}
                    onChange={(e) =>
                      setSelectedIds((prev) =>
                        e.target.checked ? [...prev, q.id] : prev.filter((id) => id !== q.id)
                      )
                    }
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                          prio === 'critical'
                            ? 'bg-[#FDF3EC] text-[#C45B3B]'
                            : prio === 'important'
                            ? 'bg-[#FDF3EC] text-mutedOrange'
                            : 'bg-ivory text-mutedOlive'
                        }`}
                      >
                        {prio}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold uppercase ${
                          q.status === 'answered' ? 'bg-softLime text-charcoal' : 'bg-ivory text-mutedOlive'
                        }`}
                      >
                        {q.status === 'answered' ? 'Answered' : 'Pending'}
                      </span>
                      {q.requirement_title && (
                        <span className="text-xs text-emeraldAccent font-medium">
                          Related: {q.requirement_title}
                        </span>
                      )}
                    </div>
                    <h3 className="font-semibold text-base">{q.question_text}</h3>
                    {q.context_reason && <p className="text-xs text-mutedOlive mt-1">Reason: {q.context_reason}</p>}
                  </div>
                </div>
                {isDeveloper && (
                  <button onClick={() => deleteQ.mutate(q.id)} className="text-mutedOlive hover:text-mutedOrange">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {q.responses?.length > 0 && (
                <div className="pl-4 border-l-2 border-emeraldAccent space-y-2">
                  {q.responses.map((r) => (
                    <div key={r.id} className="text-sm bg-ivory dark:bg-[#222721] p-3 rounded-lg">
                      <span className="font-semibold text-emeraldAccent">{r.responder_name}: </span>
                      <span>{r.response_text}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  className="br-input flex-1 text-xs"
                  placeholder="Record client's answer..."
                  value={answerMap[q.id] || ''}
                  onChange={(e) => setAnswerMap((prev) => ({ ...prev, [q.id]: e.target.value }))}
                />
                <button
                  disabled={!(answerMap[q.id] || '').trim()}
                  onClick={() => submitAnswer.mutate({ qId: q.id, text: answerMap[q.id] })}
                  className="br-btn-secondary text-xs shrink-0"
                >
                  <MessageSquare className="w-3.5 h-3.5" /> Save Answer
                </button>
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
