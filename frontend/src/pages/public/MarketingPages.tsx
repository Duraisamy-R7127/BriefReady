import React from 'react';
import { Link } from 'react-router-dom';
import { Check, ArrowRight } from 'lucide-react';

export const FeaturesPage: React.FC = () => {
  const modules = [
    ['01. Project Request Input', 'Multi-modal intake supporting rich text, PDF/DOCX/TXT uploads, and voice notes.'],
    ['02. AI Requirement Analysis', 'Gemini-powered structured JSON extraction validated with Pydantic schemas.'],
    ['03. Confirmed / Unclear / Missing', 'Human-in-the-loop requirement classification preventing silent AI assumptions.'],
    ['04. Client Questions Generator', 'Contextual clarification questions with client response tracking.'],
    ['05. Professional Project Brief', 'Editable 14-section project brief with version history and autosave.'],
    ['06. PDF Download & Share', 'Multi-page formatted PDF export with version and date metadata.'],
    ['07. Client Review & Approval', 'Tokenized review links for comments, change requests, and formal sign-off.'],
    ['08. Project Planning', 'Timeline milestones and Kanban task breakdown generated from approved scope.'],
    ['09. Development Workspace', 'Task board with priorities, assignees, progress percentages, and notes.'],
    ['10. AI Scope Change Detector', 'Impact analysis comparing new client requests against the approved baseline.'],
    ['11. Smart Budget Estimator', 'Transparent approximate cost & hours calculator with editable inputs.'],
    ['12. Voice-to-Requirement', 'In-browser audio recording & transcription sent straight to requirement analysis.'],
    ['13. Final Submission Portal', 'Centralized handover portal for live URLs, GitHub, ZIPs, PDFs, and PPTs.'],
    ['14. AI Meeting Assistant', 'Extract summaries, decisions, requirements, and action items from transcripts.'],
    ['15. Similarity Checker', 'Embedding-based duplicate, overlap, and conflict detection across requirements.'],
    ['16. AI Project Learning Guide', '12-step project-specific implementation roadmap with AI doubt mentor.'],
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <div className="max-w-2xl mb-12">
        <p className="text-xs font-semibold uppercase tracking-wider text-emeraldAccent mb-2">Capabilities</p>
        <h1 className="text-4xl font-bold mb-3">Every module built for real project delivery</h1>
        <p className="text-mutedOlive dark:text-[#A5AA9E]">
          BriefReady connects client discovery directly to engineering execution and final handover.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {modules.map(([title, desc]) => (
          <div key={title} className="br-card p-6">
            <h3 className="font-semibold text-base mb-2 text-emeraldAccent">{title}</h3>
            <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">{desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const HowItWorksPage: React.FC = () => {
  const steps = [
    { n: '1', t: 'Create Project & Capture Request', d: 'Enter project metadata, paste client notes, upload PDF/DOCX specs, or record voice requirements.' },
    { n: '2', t: 'Analyze & Triage Requirements', d: 'Gemini extracts structured requirements and classifies them as Confirmed, Unclear, or Missing.' },
    { n: '3', t: 'Clarify with Client & Lock Brief', d: 'Send targeted questions, record answers, generate the Project Brief, and export or share for client approval.' },
    { n: '4', t: 'Plan, Build, Monitor Scope & Handover', d: 'Manage tasks, check scope changes, estimate budgets, follow the AI Learning Guide, and submit final deliverables.' },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <h1 className="text-4xl font-bold mb-4">How BriefReady Works</h1>
      <p className="text-mutedOlive dark:text-[#A5AA9E] mb-10">
        A disciplined 4-stage lifecycle that keeps clients and engineering teams aligned at every milestone.
      </p>
      <div className="space-y-5">
        {steps.map((s) => (
          <div key={s.n} className="br-card p-6 flex gap-5 items-start">
            <div className="w-10 h-10 rounded-full bg-emeraldAccent text-white font-bold flex items-center justify-center shrink-0">
              {s.n}
            </div>
            <div>
              <h3 className="text-lg font-semibold mb-1">{s.t}</h3>
              <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">{s.d}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-10">
        <Link to="/register" className="br-btn-primary">
          Get Started Now <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
};

export const PricingPage: React.FC = () => {
  const plans = [
    {
      name: 'Starter',
      price: '$0',
      period: '/month',
      desc: 'For solo builders & students testing structured discovery.',
      items: ['Up to 3 active projects', 'AI Requirement Analysis (Demo/BYO Key)', 'PDF Brief Export', '12-Step Learning Guide'],
    },
    {
      name: 'Studio',
      price: '$29',
      period: '/month',
      featured: true,
      desc: 'For freelancers & boutique product teams.',
      items: ['Unlimited projects', 'Client Approval Links & Comments', 'Scope Change Detector & Budget Estimator', 'Meeting Assistant & Similarity Check'],
    },
    {
      name: 'Agency',
      price: '$79',
      period: '/month',
      desc: 'For multi-team agencies delivering client software.',
      items: ['Team collaboration & roles', 'Custom branding on PDFs', 'Priority Gemini throughput', 'Final Handover Portal'],
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <div className="text-center max-w-2xl mx-auto mb-12">
        <span className="inline-block px-3 py-1 rounded-full bg-[#FDF3EC] text-mutedOrange text-xs font-semibold mb-3">
          Sample Pricing — For Demonstration Only
        </span>
        <h1 className="text-4xl font-bold mb-3">Simple, transparent plans</h1>
        <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">
          Note: The tiers below represent sample SaaS pricing for demonstration purposes. All features in this workspace are unlocked locally.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((p) => (
          <div
            key={p.name}
            className={`br-card p-7 flex flex-col ${p.featured ? 'border-2 border-emeraldAccent' : ''}`}
          >
            <h3 className="text-lg font-bold">{p.name}</h3>
            <div className="mt-3 mb-2 flex items-baseline gap-1">
              <span className="text-3xl font-extrabold">{p.price}</span>
              <span className="text-sm text-mutedOlive">{p.period}</span>
            </div>
            <p className="text-sm text-mutedOlive dark:text-[#A5AA9E] mb-6">{p.desc}</p>
            <ul className="space-y-2.5 text-sm flex-1 mb-6">
              {p.items.map((it) => (
                <li key={it} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emeraldAccent shrink-0 mt-0.5" />
                  <span>{it}</span>
                </li>
              ))}
            </ul>
            <Link to="/register" className={p.featured ? 'br-btn-primary w-full' : 'br-btn-secondary w-full'}>
              Choose {p.name}
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
};

export const PrivacyPolicyPage: React.FC = () => (
  <div className="max-w-3xl mx-auto px-4 py-16 space-y-4">
    <h1 className="text-3xl font-bold">Privacy Policy</h1>
    <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">
      BriefReady stores only the project data, requirements, and account metadata you explicitly provide. Project data is isolated per user and authorized project members using ownership checks and Row Level Security.
    </p>
    <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">
      API keys such as Gemini credentials are stored strictly on the backend server and never exposed to client browsers.
    </p>
  </div>
);

export const TermsPage: React.FC = () => (
  <div className="max-w-3xl mx-auto px-4 py-16 space-y-4">
    <h1 className="text-3xl font-bold">Terms & Conditions</h1>
    <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">
      AI-generated requirement analyses, budget estimates, and learning guides are advisory tools. Users are responsible for reviewing and confirming requirements with their clients prior to binding commitments.
    </p>
  </div>
);
