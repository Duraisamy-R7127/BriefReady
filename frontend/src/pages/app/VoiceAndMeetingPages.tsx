import React, { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Mic, Square, Send, Users, CheckCircle2, Sparkles } from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { DemoModeBanner } from '../../components/DemoModeBanner';

export const VoiceToRequirementPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [recording, setRecording] = useState(false);
  const [language, setLanguage] = useState<'en' | 'ta'>('en');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [transcript, setTranscript] = useState('');
  const [statusMsg, setStatusMsg] = useState('Ready to record client requirements.');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<any>(null);
  const chunksRef = useRef<Blob[]>([]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      recorder.start();
      mediaRecorderRef.current = recorder;

      // Also start browser SpeechRecognition if supported as live fallback
      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRec) {
        const rec = new SpeechRec();
        rec.continuous = true;
        rec.interimResults = false;
        rec.lang = language === 'ta' ? 'ta-IN' : 'en-US';
        rec.onresult = (event: any) => {
          let added = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            if (event.results[i].isFinal) {
              added += event.results[i][0].transcript + ' ';
            }
          }
          if (added.trim()) {
            setTranscript((prev) => (prev ? `${prev} ${added.trim()}` : added.trim()));
          }
        };
        try {
          rec.start();
          recognitionRef.current = rec;
        } catch {
          // Ignore if browser speech recognition cannot start
        }
      }

      setRecording(true);
      setStatusMsg('Recording in progress... Speak clearly.');
    } catch {
      setStatusMsg('Microphone permission denied or unavailable.');
      showToast('Microphone permission is required to record audio.', 'error');
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore
    }
    setRecording(false);
    setStatusMsg('Recording stopped. You can play it back or transcribe.');
  };

  const transcribeMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      const blobToSend = audioBlob || new Blob(['demo'], { type: 'audio/webm' });
      fd.append('audio', blobToSend, 'voice-note.webm');
      fd.append('fallback_transcript', transcript);
      fd.append('language', language);
      return (
        await api.post(`/voice/${projectId}/transcribe`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      ).data;
    },
    onSuccess: (res) => {
      setTranscript(res.transcript);
      showToast(`Transcribed via ${res.ai_mode} mode.`, 'success');
    },
    onError: (err: any) => {
      showToast(err.response?.data?.detail || 'Transcription failed.', 'error');
    },
  });

  const sendToAnalysisMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('raw_text', transcript);
      fd.append('source_type', 'voice');
      fd.append('run_analysis', 'true');
      return (
        await api.post(`/analysis/${projectId}/submit`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      ).data;
    },
    onSuccess: (res) => {
      showToast(`Analyzed voice requirements (${res.requirements_created} extracted).`, 'success');
      navigate(`/app/projects/${projectId}/analysis`);
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Voice-to-Requirement Converter</h1>
        <p className="text-sm text-mutedOlive">
          Record client calls or voice memos, review the transcription, and send to AI requirement analysis.
        </p>
      </div>

      <DemoModeBanner />

      <div className="br-card p-6 space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <select
            className="br-input w-40 text-xs"
            value={language}
            onChange={(e) => setLanguage(e.target.value as 'en' | 'ta')}
            disabled={recording}
          >
            <option value="en">English (en-US)</option>
            <option value="ta">Tamil (ta-IN)</option>
          </select>
          {!recording ? (
            <button onClick={startRecording} className="br-btn-primary">
              <Mic className="w-4 h-4" /> Start Recording
            </button>
          ) : (
            <button onClick={stopRecording} className="br-btn-accent">
              <Square className="w-4 h-4" /> Stop Recording
            </button>
          )}
          <button
            onClick={() => transcribeMutation.mutate()}
            disabled={transcribeMutation.isPending}
            className="br-btn-secondary"
          >
            <Sparkles className="w-4 h-4 text-emeraldAccent" />
            {transcribeMutation.isPending ? 'Transcribing...' : 'Transcribe Audio'}
          </button>
          <span className="text-xs text-mutedOlive">{statusMsg}</span>
        </div>

        {audioUrl && (
          <div>
            <label className="br-label">Recorded Playback</label>
            <audio controls src={audioUrl} className="w-full" />
          </div>
        )}

        <div>
          <label className="br-label">Editable Transcription</label>
          <textarea
            rows={6}
            className="br-input"
            placeholder="Transcribed text appears here (or type/edit manually)..."
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
          />
        </div>

        <button
          disabled={transcript.trim().length < 10 || sendToAnalysisMutation.isPending}
          onClick={() => sendToAnalysisMutation.mutate()}
          className="br-btn-primary"
        >
          <Send className="w-4 h-4" />
          {sendToAnalysisMutation.isPending ? 'Analyzing...' : 'Send to AI Requirement Analysis'}
        </button>
      </div>
    </div>
  );
};

export const MeetingAssistantPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [title, setTitle] = useState('');
  const [transcript, setTranscript] = useState('');

  const { data: meetings = [], isLoading } = useQuery({
    queryKey: ['meetings', projectId],
    queryFn: async () => (await api.get(`/meetings/${projectId}`)).data,
  });

  const analyzeMutation = useMutation({
    mutationFn: async () => (await api.post(`/meetings/${projectId}`, { title, transcript_text: transcript })).data,
    onSuccess: () => {
      setTitle('');
      setTranscript('');
      queryClient.invalidateQueries({ queryKey: ['meetings', projectId] });
      showToast('Meeting transcript analyzed!', 'success');
    },
  });

  const saveToProject = useMutation({
    mutationFn: async (meetingId: string) => (await api.post(`/meetings/${projectId}/${meetingId}/save-to-project`)).data,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['requirements', projectId] });
      queryClient.invalidateQueries({ queryKey: ['tasks', projectId] });
      showToast(`Saved ${res.requirements_added} requirements and ${res.tasks_added} tasks.`, 'success');
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">AI Client Meeting Assistant</h1>
        <p className="text-sm text-mutedOlive">
          Extract summaries, decisions, new requirements, and action items from client meeting transcripts.
        </p>
      </div>

      <DemoModeBanner />

      <div className="br-card p-6 space-y-4">
        <div>
          <label className="br-label">Meeting Title *</label>
          <input
            type="text"
            className="br-input"
            placeholder="e.g., Discovery Call #2 — Payment & Admin Flows"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div>
          <label className="br-label">Meeting Transcript *</label>
          <textarea
            rows={5}
            className="br-input"
            placeholder="Paste meeting notes or transcript..."
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
          />
        </div>
        <button
          disabled={!title.trim() || transcript.trim().length < 15 || analyzeMutation.isPending}
          onClick={() => analyzeMutation.mutate()}
          className="br-btn-primary"
        >
          <Users className="w-4 h-4" />
          {analyzeMutation.isPending ? 'Extracting insights...' : 'Analyze Meeting'}
        </button>
      </div>

      {isLoading ? (
        <div className="br-card h-40 animate-pulse" />
      ) : (
        <div className="space-y-4">
          {meetings.map((m: any) => (
            <div key={m.id} className="br-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-bold">{m.title}</h3>
                <button onClick={() => saveToProject.mutate(m.id)} className="br-btn-secondary text-xs">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emeraldAccent" /> Save Items to Project
                </button>
              </div>
              <p className="text-sm">{m.summary}</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div>
                  <h4 className="font-semibold text-emeraldAccent mb-1">Decisions</h4>
                  <ul className="list-disc pl-5 space-y-1">
                    {(m.decisions || []).map((d: string, i: number) => <li key={i}>{d}</li>)}
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold text-emeraldAccent mb-1">New Requirements</h4>
                  <ul className="list-disc pl-5 space-y-1">
                    {(m.new_requirements || []).map((r: string, i: number) => <li key={i}>{r}</li>)}
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold text-mutedOrange mb-1">Action Items</h4>
                  <ul className="list-disc pl-5 space-y-1">
                    {(m.action_items || []).map((a: any) => (
                      <li key={a.id}>{a.description} ({a.owner_name || 'Unassigned'})</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
