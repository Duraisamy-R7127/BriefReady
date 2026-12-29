import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquare, Send } from 'lucide-react';
import { api } from '../../services/api';
import { Project } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { EmptyState } from '../../components/EmptyState';

export const MessagesPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [selectedId, setSelectedId] = useState(projectId || '');
  const [text, setText] = useState('');

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ['projects'],
    queryFn: async () => (await api.get('/projects')).data,
  });

  useEffect(() => {
    if (projectId) {
      setSelectedId(projectId);
    } else if (!selectedId && projects.length > 0) {
      setSelectedId(projects[0].id);
    }
  }, [projectId, projects, selectedId]);

  const { data: messages = [], isLoading } = useQuery({
    queryKey: ['messages', selectedId],
    queryFn: async () => (await api.get(`/messages/${selectedId}`)).data,
    enabled: !!selectedId,
  });

  const sendMutation = useMutation({
    mutationFn: async () => (await api.post(`/messages/${selectedId}`, { message_text: text })).data,
    onSuccess: () => {
      setText('');
      queryClient.invalidateQueries({ queryKey: ['messages', selectedId] });
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Could not send message.', 'error'),
  });

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !selectedId) return;
    sendMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Project Messages</h1>
          <p className="text-sm text-mutedOlive">Direct communication between Client and Assigned Developer.</p>
        </div>
        {!projectId && projects.length > 0 && (
          <select className="br-input sm:w-64" value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        )}
      </div>

      {!selectedId ? (
        <EmptyState
          icon={MessageSquare}
          title="No project selected"
          description="Select or create a project to exchange messages."
        />
      ) : (
        <div className="br-card p-6 flex flex-col h-[520px]">
          <div className="flex-1 overflow-y-auto space-y-3 pr-1 mb-4">
            {isLoading ? (
              <div className="animate-pulse h-24 bg-ivory rounded-lg" />
            ) : messages.length === 0 ? (
              <p className="text-sm text-mutedOlive text-center py-12">
                No messages yet. Start the conversation below.
              </p>
            ) : (
              messages.map((m: any) => {
                const isMe = m.sender_id === user?.id;
                return (
                  <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-md rounded-xl px-4 py-2.5 text-sm ${
                        isMe
                          ? 'bg-emeraldAccent text-white'
                          : 'bg-ivory dark:bg-[#222721] text-charcoal dark:text-[#F2F2EC]'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-[11px] opacity-80 mb-0.5">
                        <span className="font-bold">{m.sender_name}</span>
                        <span className="uppercase">({m.sender_role})</span>
                      </div>
                      <p>{m.message_text}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={handleSend} className="flex gap-2 pt-3 border-t border-warmBorder dark:border-[#3A4238]">
            <input
              type="text"
              className="br-input flex-1"
              placeholder="Write a message..."
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button type="submit" disabled={!text.trim() || sendMutation.isPending} className="br-btn-primary shrink-0">
              <Send className="w-4 h-4" /> Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
