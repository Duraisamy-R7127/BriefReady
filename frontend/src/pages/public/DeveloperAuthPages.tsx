import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Code2, Sparkles, ShieldCheck, Kanban, Compass } from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

export const DeveloperLandingPage: React.FC = () => {
  const pillars = [
    { icon: Compass, title: 'Discover Client Requests', desc: 'Browse open client projects filtered by tech stack, skills, budget, and deadline.' },
    { icon: Sparkles, title: 'AI Requirement Analysis', desc: 'Convert client specs into verified requirements, briefs, and multi-page PDFs.' },
    { icon: Kanban, title: 'Plan, Build & Track Time', desc: 'Manage milestones, Kanban tasks, overdue alerts, scope changes, and time logs.' },
    { icon: ShieldCheck, title: 'Structured Handover', desc: 'Deliver GitHub repos, live URLs, reports, and documentation with client sign-off.' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-16 animate-fade-in">
      <div className="max-w-3xl space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-softLime/80 text-charcoal text-xs font-semibold">
          <Code2 className="w-3.5 h-3.5 text-emeraldAccent" />
          BriefReady Developer Portal
        </div>
        <h1 className="text-4xl sm:text-5xl font-extrabold leading-tight">
          Build client software with{' '}
          <span className="text-emeraldAccent">verified specs and zero guesswork.</span>
        </h1>
        <p className="text-lg text-mutedOlive dark:text-[#A5AA9E]">
          Accept client project requests, run Gemini requirement analysis, lock approved briefs, track tasks and time, and ship clean deliverables.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link to="/developer/register" className="br-btn-primary px-6 py-3">
            Join as Developer <ArrowRight className="w-4 h-4" />
          </Link>
          <Link to="/developer/login" className="br-btn-secondary px-6 py-3">
            Developer Sign In
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {pillars.map((p) => {
          const Icon = p.icon;
          return (
            <div key={p.title} className="br-card p-6">
              <div className="w-10 h-10 rounded-lg bg-softLime/70 text-emeraldAccent flex items-center justify-center mb-4">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-base mb-1.5">{p.title}</h3>
              <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">{p.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const DeveloperRegisterPage: React.FC = () => {
  const { register: registerUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [skills, setSkills] = useState('React, TypeScript, FastAPI, PostgreSQL');
  const [experienceLevel, setExperienceLevel] = useState('intermediate');
  const [techExpertise, setTechExpertise] = useState('Full-Stack Web, AI Integration');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setErrorMsg('Please accept the Terms and Conditions.');
      return;
    }
    setLoading(true);
    try {
      await registerUser({
        full_name: fullName,
        email,
        password,
        role: 'developer',
        phone,
        skills: skills.split(',').map((s) => s.trim()).filter(Boolean),
        experience_level: experienceLevel,
        tech_expertise: techExpertise.split(',').map((s) => s.trim()).filter(Boolean),
      });
      showToast('Developer account created!', 'success');
      navigate('/developer/dashboard');
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="br-card w-full max-w-lg p-8">
        <BrandLogo />
        <h1 className="text-2xl font-bold mt-4">Developer Registration</h1>
        <p className="text-sm text-mutedOlive mt-1 mb-5">
          Create your developer profile to accept client projects and manage delivery.
        </p>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-lg bg-[#FDF3EC] border border-mutedOrange/50 text-xs text-charcoal">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="br-label">Full Name *</label>
              <input type="text" required className="br-input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div>
              <label className="br-label">Email *</label>
              <input type="email" required className="br-input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="br-label">Phone (optional)</label>
              <input type="text" className="br-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div>
              <label className="br-label">Experience Level</label>
              <select className="br-input" value={experienceLevel} onChange={(e) => setExperienceLevel(e.target.value)}>
                <option value="junior">Junior (0–2 yrs)</option>
                <option value="intermediate">Intermediate (2–5 yrs)</option>
                <option value="senior">Senior (5+ yrs)</option>
                <option value="architect">Lead / Architect</option>
              </select>
            </div>
          </div>

          <div>
            <label className="br-label">Skills (comma-separated)</label>
            <input type="text" className="br-input" value={skills} onChange={(e) => setSkills(e.target.value)} />
          </div>

          <div>
            <label className="br-label">Technology Expertise (comma-separated)</label>
            <input type="text" className="br-input" value={techExpertise} onChange={(e) => setTechExpertise(e.target.value)} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="br-label">Password *</label>
              <input type="password" required className="br-input" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div>
              <label className="br-label">Confirm Password *</label>
              <input type="password" required className="br-input" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={acceptedTerms} onChange={(e) => setAcceptedTerms(e.target.checked)} />
            <span>
              I accept the <Link to="/terms" className="text-emeraldAccent underline">Terms and Conditions</Link>
            </span>
          </label>

          <button type="submit" disabled={loading} className="br-btn-primary w-full">
            {loading ? 'Creating Developer Account...' : 'Create Developer Account'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-mutedOlive">
          Already registered?{' '}
          <Link to="/developer/login" className="text-emeraldAccent font-semibold hover:underline">
            Developer Sign In
          </Link>
        </p>
      </div>
    </div>
  );
};

export const DeveloperLoginPage: React.FC = () => {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const user = await login(email, password);
      showToast('Signed in to BriefReady.', 'success');
      if (user.role === 'client') {
        navigate('/app/dashboard');
      } else {
        navigate('/developer/dashboard');
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Invalid credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="br-card w-full max-w-md p-8">
        <BrandLogo />
        <h1 className="text-2xl font-bold mt-4">Developer Sign In</h1>
        <p className="text-sm text-mutedOlive mt-1 mb-5">Access your assigned projects, tasks, and AI tools.</p>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-lg bg-[#FDF3EC] border border-mutedOrange/50 text-xs text-charcoal">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="br-label">Email</label>
            <input type="email" required className="br-input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="br-label">Password</label>
              <Link to="/forgot-password" className="text-xs text-emeraldAccent hover:underline mb-1.5">
                Forgot password?
              </Link>
            </div>
            <input type="password" required className="br-input" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <button type="submit" disabled={loading} className="br-btn-primary w-full">
            {loading ? 'Signing in...' : 'Sign In to Developer Portal'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-mutedOlive">
          Need a developer account?{' '}
          <Link to="/developer/register" className="text-emeraldAccent font-semibold hover:underline">
            Register here
          </Link>
        </p>
      </div>
    </div>
  );
};
