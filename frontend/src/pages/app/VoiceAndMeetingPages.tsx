import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Mic, Square, Send, Users, CheckCircle2, Sparkles, RefreshCw, AlertTriangle } from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { DemoModeBanner } from '../../components/DemoModeBanner';

type VoiceState = 'idle' | 'recording' | 'stopped' | 'transcribing' | 'completed' | 'failed';

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg'];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

export const VoiceToRequirementPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [language, setLanguage] = useState<'en' | 'ta' | 'hi' | 'ta-en'>('en');
  const [durationSec, setDurationSec] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [transcript, setTranscript] = useState('');
  const [statusMsg, setStatusMsg] = useState('Ready to record client requirements.');
  const [errorMsg, setErrorMsg] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<any>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const liveSpeechRef = useRef('');

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const transcribeMutation = useMutation({
    mutationFn: async (blobArg?: Blob) => {
      const targetBlob = blobArg || audioBlob;
      if (!targetBlob || targetBlob.size === 0) {
        throw new Error('Recorded audio is empty. Please record again.');
      }
      setVoiceState('transcribing');
      setErrorMsg('');
      setStatusMsg('Transcribing recorded audio...');

      const fd = new FormData();
      const ext = targetBlob.type.includes('mp4') ? 'm4a' : targetBlob.type.includes('ogg') ? 'ogg' : 'webm';
      fd.append('audio', targetBlob, `voice-note.${ext}`);
      fd.append('fallback_transcript', liveSpeechRef.current || transcript);
      fd.append('language', language);
      if (projectId) fd.append('project_id', projectId);

      const { data } = await api.post('/voice/transcribe', fd, { timeout: 50000 });
      return data;
    },
    onSuccess: (res) => {
      const text = res.transcription || res.transcript || '';
      setTranscript(text);
      setVoiceState('completed');
      setErrorMsg('');
      setStatusMsg(res.message || `Transcription completed (${res.ai_mode} mode).`);
      showToast('Transcription completed!', 'success');
    },
    onError: (err: any) => {
      const msg =
        err.response?.data?.detail ||
        (err.code === 'ECONNABORTED' ? 'Transcription request timed out. Please retry.' : err.message) ||
        'Transcription failed.';
      setVoiceState('failed');
      setErrorMsg(msg);
      setStatusMsg('Transcription failed.');
      showToast(msg, 'error');
    },
  });

  const startRecording = async () => {
    if (voiceState === 'recording' || transcribeMutation.isPending) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      const msg = 'Your browser does not support MediaRecorder audio recording.';
      setErrorMsg(msg);
      setVoiceState('failed');
      showToast(msg, 'error');
      return;
    }

    setErrorMsg('');
    liveSpeechRef.current = '';
    setDurationSec(0);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickSupportedMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((t) => t.stop());

        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        if (blob.size === 0) {
          setVoiceState('failed');
          setErrorMsg('No audio data was captured. Please check your microphone and try again.');
          setStatusMsg('Empty recording.');
          return;
        }

        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        setVoiceState('stopped');
        setStatusMsg('Recording stopped. Starting transcription...');

        // Automatically transcribe as soon as recording stops
        transcribeMutation.mutate(blob);
      };

      recorder.start(250);
      mediaRecorderRef.current = recorder;

      timerRef.current = window.setInterval(() => {
        setDurationSec((s) => s + 1);
      }, 1000);

      // Browser SpeechRecognition live assist
      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRec) {
        const rec = new SpeechRec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = language === 'ta' || language === 'ta-en' ? 'ta-IN' : language === 'hi' ? 'hi-IN' : 'en-US';
        rec.onresult = (event: any) => {
          let combined = '';
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0].transcript + ' ';
          }
          if (combined.trim()) {
            liveSpeechRef.current = combined.trim();
            setTranscript(combined.trim());
          }
        };
        try {
          rec.start();
          recognitionRef.current = rec;
        } catch {
          // Ignore browser speech start errors
        }
      }

      setVoiceState('recording');
      setStatusMsg('Recording in progress... Speak clearly.');
    } catch (err: any) {
      const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
      const msg = denied
        ? 'Microphone permission denied. Please allow microphone access in browser settings.'
        : 'Unable to access microphone.';
      setVoiceState('failed');
      setErrorMsg(msg);
      setStatusMsg(msg);
      showToast(msg, 'error');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore
    }
  };

  const sendToAnalysisMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('raw_text', transcript.trim());
      fd.append('source_type', 'voice');
      fd.append('run_analysis', 'true');
      return (await api.post(`/analysis/${projectId}/submit`, fd)).data;
    },
    onSuccess: (res) => {
      showToast(`Analyzed voice requirements (${res.requirements_created} extracted).`, 'success');
      navigate(`/app/projects/${projectId}/analysis`);
    },
    onError: (err: any) => {
      showToast(err.response?.data?.detail || 'Failed to run AI analysis.', 'error');
    },
  });

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Voice-to-Requirement Converter</h1>
        <p className="text-sm text-mutedOlive">
          Record client calls or voice memos, automatically transcribe speech, edit text, and send to AI requirement analysis.
        </p>
      </div>

      <DemoModeBanner />

      <div className="br-card p-6 space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <select
            className="br-input w-48 text-xs"
            value={language}
            onChange={(e) => setLanguage(e.target.value as any)}
            disabled={voiceState === 'recording' || transcribeMutation.isPending}
          >
            <option value="en">English (en-US)</option>
            <option value="ta">Tamil (ta-IN)</option>
            <option value="hi">Hindi (hi-IN)</option>
            <option value="ta-en">Tanglish (Tamil + English)</option>
          </select>

          {voiceState !== 'recording' ? (
            <button
              onClick={startRecording}
              disabled={transcribeMutation.isPending}
              className="br-btn-primary"
            >
              <Mic className="w-4 h-4" /> Start Recording
            </button>
          ) : (
            <button onClick={stopRecording} className="br-btn-accent">
              <Square className="w-4 h-4" /> Stop Recording ({formatDuration(durationSec)})
            </button>
          )}

          {audioBlob && voiceState !== 'recording' && (
            <button
              onClick={() => transcribeMutation.mutate(audioBlob)}
              disabled={transcribeMutation.isPending}
              className="br-btn-secondary"
            >
              {voiceState === 'failed' ? (
                <>
                  <RefreshCw className="w-4 h-4" /> Retry Transcription
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-emeraldAccent" />
                  {transcribeMutation.isPending ? 'Transcribing...' : 'Re-Transcribe Audio'}
                </>
              )}
            </button>
          )}

          <span className="text-xs text-mutedOlive">
            {voiceState === 'transcribing' ? '⏳ ' : ''}
            {statusMsg}
          </span>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-[#FDF3EC] border border-mutedOrange/40 text-xs text-charcoal">
            <AlertTriangle className="w-4 h-4 text-mutedOrange shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {audioUrl && (
          <div>
            <label className="br-label">Recorded Audio Playback ({formatDuration(durationSec)})</label>
            <audio controls src={audioUrl} className="w-full" />
          </div>
        )}

        <div>
          <label className="br-label">Editable Transcription</label>
          <textarea
            rows={6}
            className="br-input"
            placeholder="Your transcribed speech will appear here automatically after recording stops (or type/edit manually)..."
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
          />
        </div>

        <button
          disabled={
            transcript.trim().length < 5 ||
            transcribeMutation.isPending ||
            sendToAnalysisMutation.isPending
          }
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
