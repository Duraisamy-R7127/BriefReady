import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LifeBuoy, ChevronDown, ChevronUp, Send, BookOpen, CheckCircle2 } from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';

const FAQS = [
  {
    q: 'How does BriefReady prevent AI from guessing client requirements?',
    a: 'Every extracted requirement is classified as Confirmed, Unclear, or Missing. Unclear and Missing items are never treated as confirmed baseline facts until you or your client explicitly confirm them.',
  },
  {
    q: 'What happens if GEMINI_API_KEY is not configured?',
    a: 'BriefReady automatically runs in clearly labelled Demo AI Mode so you can test every workflow (analysis, brief generation, scope detection, meetings, learning guide) with real database persistence.',
  },
  {
    q: 'How do clients review and approve a Project Brief?',
    a: 'Open Client Approval inside your project, create a secure review link, and share it. Clients can view the brief, leave section comments, request changes, or formally approve without needing an account.',
  },
  {
    q: 'Can I export a multi-page PDF of my Project Brief?',
    a: 'Yes. In Project Brief or PDF Documents, click Export PDF to generate a formatted multi-page PDF containing project metadata, version number, date, and all 14 brief sections.',
  },
];

const GUIDES = [
  ['1. Create & Capture', 'Create a project and submit client text, PDF/DOCX uploads, or voice recordings in Request Input.'],
  ['2. Triage & Clarify', 'Review AI Analysis, verify Confirmed vs. Unclear/Missing items in Classification, and resolve Client Questions.'],
  ['3. Brief & Client Sign-Off', 'Generate the 14-section Project Brief, export a PDF, and send a Client Approval link for sign-off.'],
  ['4. Plan, Build & Handover', 'Generate milestones and tasks, monitor Scope Detector, track progress, and submit deliverables in Final Submission.'],
];

export const HelpSupportPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('general');
  const [message, setMessage] = useState('');

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['support-requests'],
    queryFn: async () => (await api.get('/workspace/support')).data,
  });

  const submitMutation = useMutation({
    mutationFn: async () => (await api.post('/workspace/support', { subject, category, message })).data,
    onSuccess: () => {
      setSubject('');
      setMessage('');
      queryClient.invalidateQueries({ queryKey: ['support-requests'] });
      showToast('Support request submitted and saved.', 'success');
    },
    onError: (err: any) => {
      showToast(err.response?.data?.detail || 'Please check your message and try again.', 'error');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (subject.trim().length < 3 || message.trim().length < 10) {
      showToast('Subject (min 3 chars) and message (min 10 chars) are required.', 'error');
      return;
    }
    submitMutation.mutate();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold">Help & Support</h1>
        <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">
          Platform guides, frequently asked questions, and direct support requests.
        </p>
      </div>

      {/* Step-by-Step Platform Guides */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-emeraldAccent" /> Quick-Start Platform Guide
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {GUIDES.map(([title, desc]) => (
            <div key={title} className="br-card p-5">
              <h3 className="font-semibold text-sm text-emeraldAccent mb-1.5">{title}</h3>
              <p className="text-xs text-mutedOlive dark:text-[#A5AA9E] leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* FAQs */}
        <div className="lg:col-span-6 space-y-3">
          <h2 className="text-lg font-bold">Frequently Asked Questions</h2>
          <div className="space-y-2.5">
            {FAQS.map((item, idx) => (
              <div key={idx} className="br-card overflow-hidden">
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-3 font-semibold text-sm"
                >
                  <span>{item.q}</span>
                  {openFaq === idx ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
                </button>
                {openFaq === idx && (
                  <div className="px-5 pb-4 text-sm text-mutedOlive dark:text-[#A5AA9E] border-t border-warmBorder/50 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Contact / Support Form */}
        <div className="lg:col-span-6 space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <LifeBuoy className="w-5 h-5 text-emeraldAccent" /> Submit a Support Request
          </h2>
          <form onSubmit={handleSubmit} className="br-card p-6 space-y-4">
            <div>
              <label className="br-label">Subject *</label>
              <input
                type="text"
                className="br-input"
                placeholder="Brief summary of your question or issue"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
            <div>
              <label className="br-label">Category</label>
              <select className="br-input" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="general">General Question</option>
                <option value="ai_analysis">AI Analysis & Gemini</option>
                <option value="approvals">Client Approvals & PDF</option>
                <option value="account">Account & Permissions</option>
                <option value="bug">Bug Report</option>
              </select>
            </div>
            <div>
              <label className="br-label">Message *</label>
              <textarea
                rows={4}
                className="br-input"
                placeholder="Describe what you need help with (minimum 10 characters)..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>
            <button type="submit" disabled={submitMutation.isPending} className="br-btn-primary">
              <Send className="w-4 h-4" />
              {submitMutation.isPending ? 'Submitting...' : 'Submit Request'}
            </button>
          </form>

          {!isLoading && tickets.length > 0 && (
            <div className="br-card p-5 space-y-3">
              <h3 className="text-sm font-bold">Your Submitted Requests</h3>
              {tickets.map((t: any) => (
                <div key={t.id} className="p-3 rounded-lg bg-ivory dark:bg-[#222721] flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">{t.subject}</p>
                    <p className="text-xs text-mutedOlive mt-0.5">{t.message}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-softLime text-charcoal text-[11px] font-semibold uppercase shrink-0">
                    <CheckCircle2 className="w-3 h-3 text-emeraldAccent" /> {t.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
