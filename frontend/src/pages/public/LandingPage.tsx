import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Sparkles,
  CheckCircle2,
  FileText,
  ShieldCheck,
  GitCompare,
  GraduationCap,
  Mic,
  DollarSign,
  Briefcase,
  Building2,
  UserCheck,
  Kanban,
  Laptop,
} from 'lucide-react';

export const LandingPage: React.FC = () => {
  const [previewTab, setPreviewTab] = useState<'triage' | 'brief' | 'scope'>('triage');

  const workflow = [
    { step: '01', title: 'Capture Ideas', desc: 'Text, PDF/DOCX, or voice recordings from client discovery.' },
    { step: '02', title: 'AI Classification', desc: 'Separate Confirmed facts from Unclear or Missing gaps.' },
    { step: '03', title: 'Client Sign-off', desc: 'Generate polished briefs, PDFs, and shareable approval links.' },
    { step: '04', title: 'Guided Delivery', desc: 'Plan milestones, detect scope creep, and learn as you build.' },
  ];

  const targetUsers = [
    {
      icon: GraduationCap,
      title: 'Students & Student Project Teams',
      desc: 'Clarify academic, final-year, and hackathon project requirements before writing code.',
      points: ['Academic & final-year projects', 'Hackathon scoping', 'Requirement clarity'],
    },
    {
      icon: Laptop,
      title: 'Freelancers',
      desc: 'Turn vague client messages into verified briefs and prevent unpaid rework.',
      points: ['Client requirement clarification', 'Prevent scope confusion', 'Reduce unpaid rework'],
    },
    {
      icon: Building2,
      title: 'Small Agencies & Startups',
      desc: 'Align product, design, and engineering around a single documented project baseline.',
      points: ['Shared project understanding', 'Team coordination', 'Requirement documentation'],
    },
    {
      icon: UserCheck,
      title: 'Clients & Business Owners',
      desc: 'Share ideas in plain language, answer focused questions, and approve clear briefs.',
      points: ['Explain project ideas', 'Answer clarification questions', 'Review & approve briefs'],
    },
    {
      icon: Kanban,
      title: 'Project Managers & Dev Teams',
      desc: 'Manage verified requirements, track milestones, and control scope changes.',
      points: ['Manage requirements', 'Track tasks & milestones', 'Monitor scope & delivery'],
    },
    {
      icon: Briefcase,
      title: 'Software Development Companies',
      desc: 'Convert unstructured client requests into structured briefs and predictable delivery.',
      points: ['Structured project briefs', 'Improved project planning', 'Manage client expectations'],
    },
  ];

  const highlights = [
    { icon: Sparkles, title: 'Structured Requirement Analysis', desc: 'Extract functional, non-functional, security, and module specs with Gemini AI.' },
    { icon: CheckCircle2, title: 'Confirmed vs. Missing Guardrails', desc: 'Never mistake an AI assumption for a confirmed client requirement.' },
    { icon: FileText, title: 'Versioned Project Briefs & PDF', desc: 'Edit every section with autosave and export client-ready multi-page PDFs.' },
    { icon: ShieldCheck, title: 'Shareable Client Approval Portal', desc: 'Collect section comments, change requests, and formal sign-off with timestamps.' },
    { icon: GitCompare, title: 'AI Scope Change Detector', desc: 'Compare new client requests against your approved baseline before committing.' },
    { icon: GraduationCap, title: 'Project-Specific Learning Guide', desc: '12-step implementation roadmap tailored to your exact project stack.' },
    { icon: Mic, title: 'Voice-to-Requirement Converter', desc: 'Record client calls in-browser and convert speech straight into requirements.' },
    { icon: DollarSign, title: 'Transparent Budget Estimator', desc: 'Calculate approximate effort and cost breakdowns with manual overrides.' },
  ];

  return (
    <div className="animate-fade-in">
      {/* Hero Section */}
      <section className="pt-16 pb-20 sm:pt-24 sm:pb-28 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-softLime/80 text-charcoal text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-emeraldAccent" />
              AI-Powered Client Requirement & Project Delivery Platform
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.08] tracking-tight">
              From Client Ideas to{' '}
              <span className="text-emeraldAccent">Successful Project Delivery.</span>
            </h1>
            <p className="text-lg text-mutedOlive dark:text-[#B5BAAD] max-w-2xl leading-relaxed">
              BriefReady transforms messy client notes, voice memos, and documents into verified requirements, client-approved project briefs, realistic plans, and step-by-step build guidance.
            </p>
            <div className="flex flex-wrap gap-3.5 pt-2">
              <Link to="/register" className="br-btn-primary px-6 py-3 text-base">
                Start Your Project <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/features" className="br-btn-secondary px-6 py-3 text-base">
                Explore Features
              </Link>
            </div>
            <div className="pt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-warmBorder dark:border-[#3A4238]">
              {[
                ['17 Modules', 'End-to-end delivery'],
                ['Pydantic AI', 'Structured validation'],
                ['Client Links', 'Versioned sign-off'],
                ['12-Step Guide', 'Project-specific'],
              ].map(([k, v]) => (
                <div key={k}>
                  <p className="text-sm font-bold text-charcoal dark:text-white">{k}</p>
                  <p className="text-xs text-mutedOlive">{v}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="br-card p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-warmBorder dark:border-[#3A4238] pb-3 gap-2">
                <div className="flex gap-1.5">
                  {(
                    [
                      ['triage', 'Triage'],
                      ['brief', 'Brief'],
                      ['scope', 'Scope Guard'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => setPreviewTab(key)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                        previewTab === key
                          ? 'bg-emeraldAccent text-white'
                          : 'text-mutedOlive hover:bg-ivory dark:hover:bg-[#222721]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-softLime text-charcoal text-[11px] font-semibold">
                  v1.2 Live
                </span>
              </div>

              {previewTab === 'triage' && (
                <div className="space-y-3 animate-fade-in">
                  <div className="p-3 rounded-lg bg-ivory dark:bg-[#222721] border border-warmBorder dark:border-[#3A4238]">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-emeraldAccent">CONFIRMED</span>
                      <span className="text-[11px] text-mutedOlive">High Priority</span>
                    </div>
                    <p className="text-sm font-medium">Role-based client portal with PDF brief export</p>
                  </div>
                  <div className="p-3 rounded-lg bg-[#FDF3EC] dark:bg-[#342921] border border-mutedOrange/30">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-mutedOrange">UNCLEAR — NEEDS CLIENT INPUT</span>
                      <span className="text-[11px] text-mutedOlive">Question #2</span>
                    </div>
                    <p className="text-sm font-medium">Payment gateway & multi-currency invoicing rules</p>
                  </div>
                  <div className="p-3 rounded-lg bg-ivory dark:bg-[#222721] border border-warmBorder dark:border-[#3A4238]">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-mutedOlive">MISSING</span>
                      <span className="text-[11px] text-mutedOlive">Security</span>
                    </div>
                    <p className="text-sm font-medium">Data retention window & GDPR export expectations</p>
                  </div>
                </div>
              )}

              {previewTab === 'brief' && (
                <div className="space-y-3 animate-fade-in text-sm">
                  <div className="p-3 rounded-lg bg-ivory dark:bg-[#222721]">
                    <p className="text-xs font-bold uppercase text-emeraldAccent mb-1">Executive Summary</p>
                    <p className="text-xs text-mutedOlive dark:text-[#A5AA9E]">
                      Telehealth Patient Booking Portal with verified roles, milestone schedule, and acceptance criteria ready for client sign-off.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-lg bg-softLime/50 dark:bg-emeraldAccent/20">
                      <p className="font-bold">14 Sections</p>
                      <p className="text-mutedOlive">Autosaved & versioned</p>
                    </div>
                    <div className="p-3 rounded-lg bg-ivory dark:bg-[#222721]">
                      <p className="font-bold">Multi-Page PDF</p>
                      <p className="text-mutedOlive">Client-ready export</p>
                    </div>
                  </div>
                </div>
              )}

              {previewTab === 'scope' && (
                <div className="space-y-3 animate-fade-in">
                  <div className="p-3 rounded-lg bg-[#FDF3EC] dark:bg-[#342921] border border-mutedOrange/30 text-xs space-y-1">
                    <p className="font-bold text-mutedOrange">NEW SCOPE REQUEST DETECTED</p>
                    <p className="font-medium text-sm">"Add insurance OCR scanner to mobile app"</p>
                    <p className="text-mutedOlive">Impact: +4 days timeline • +16 engineering hours</p>
                  </div>
                  <div className="p-3 rounded-lg bg-ivory dark:bg-[#222721] text-xs">
                    Baseline remains locked until explicit client approval is recorded.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Workflow Visualization */}
      <section className="py-16 bg-white border-y border-warmBorder dark:bg-darkSurface dark:border-[#3A4238]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold uppercase tracking-wider text-emeraldAccent mb-2">
              End-to-End Workflow
            </p>
            <h2 className="text-3xl font-bold">Four structured stages from discovery to handover</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {workflow.map((item) => (
              <div key={item.step} className="p-6 rounded-xl bg-ivory border border-warmBorder dark:bg-darkBg dark:border-[#3A4238]">
                <span className="text-xs font-bold text-emeraldAccent tracking-widest">{item.step}</span>
                <h3 className="text-lg font-bold mt-2 mb-2">{item.title}</h3>
                <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emeraldAccent mb-2">
              17 Integrated Modules
            </p>
            <h2 className="text-3xl font-bold">Everything agencies & builders need in one place</h2>
          </div>
          <Link to="/features" className="text-sm font-semibold text-emeraldAccent hover:underline inline-flex items-center gap-1">
            View all 17 features <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {highlights.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="br-card-interactive p-6">
                <div className="w-10 h-10 rounded-lg bg-softLime/70 text-emeraldAccent flex items-center justify-center mb-4 dark:bg-emeraldAccent/20">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-base mb-1.5">{f.title}</h3>
                <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Target Users Section */}
      <section className="py-16 bg-white border-t border-warmBorder dark:bg-darkSurface dark:border-[#3A4238]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold uppercase tracking-wider text-emeraldAccent mb-2">
              Built For Every Delivery Team
            </p>
            <h2 className="text-3xl font-bold">Who uses BriefReady?</h2>
            <p className="text-sm text-mutedOlive dark:text-[#A5AA9E] mt-2">
              Designed for anyone turning unstructured project ideas into verified specifications and successful software.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {targetUsers.map((u) => {
              const Icon = u.icon;
              return (
                <div key={u.title} className="br-card-interactive p-6 space-y-3">
                  <div className="w-10 h-10 rounded-lg bg-softLime/70 text-emeraldAccent flex items-center justify-center dark:bg-emeraldAccent/20">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-base">{u.title}</h3>
                  <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">{u.desc}</p>
                  <ul className="space-y-1 text-xs text-mutedOlive dark:text-[#B5BAAD] pt-1">
                    {u.points.map((pt) => (
                      <li key={pt} className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emeraldAccent shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="rounded-2xl bg-charcoal text-white p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-bold mb-2">Ready to ship with zero requirement guesswork?</h2>
            <p className="text-sm text-white/75">
              Create your workspace, import your first client brief, and generate a structured plan in minutes.
            </p>
          </div>
          <Link to="/register" className="br-btn-primary px-6 py-3 text-base shrink-0">
            Start Your Project <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  );
};
