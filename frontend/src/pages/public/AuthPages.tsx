import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { api } from '../../services/api';
import { BrandLogo } from '../../components/BrandLogo';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const registerSchema = z.object({
  full_name: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  company: z.string().optional(),
  job_title: z.string().optional(),
});

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [errorMsg, setErrorMsg] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    setErrorMsg('');
    try {
      const user = await login(values.email, values.password);
      showToast('Welcome back to BriefReady!', 'success');
      if (user.role === 'developer' || user.role === 'owner' || user.role === 'admin') {
        navigate('/developer/dashboard');
      } else {
        navigate('/app/dashboard');
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Invalid email or password.');
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="br-card w-full max-w-md p-8">
        <div className="mb-6">
          <BrandLogo />
          <h1 className="text-2xl font-bold mt-4">Sign in to your workspace</h1>
          <p className="text-sm text-mutedOlive dark:text-[#A5AA9E] mt-1">
            Automatically routes you to your Client or Developer Portal.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-lg bg-[#FDF3EC] border border-mutedOrange/50 text-xs text-charcoal">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="br-label">Email</label>
            <input type="email" className="br-input" placeholder="you@company.com" {...register('email')} />
            {errors.email && <p className="text-xs text-mutedOrange mt-1">{errors.email.message}</p>}
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="br-label">Password</label>
              <Link to="/forgot-password" className="text-xs text-emeraldAccent hover:underline mb-1.5">
                Forgot password?
              </Link>
            </div>
            <input type="password" className="br-input" placeholder="••••••••" {...register('password')} />
            {errors.password && <p className="text-xs text-mutedOrange mt-1">{errors.password.message}</p>}
          </div>
          <button type="submit" disabled={isSubmitting} className="br-btn-primary w-full">
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-mutedOlive space-y-2">
          <p>
            New to BriefReady?{' '}
            <Link to="/register" className="text-emeraldAccent font-semibold hover:underline">
              Create an account
            </Link>
          </p>
          <p className="text-xs">
            Are you a software developer?{' '}
            <Link to="/developer" className="text-emeraldAccent font-semibold hover:underline">
              Visit Developer Portal
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { register: registerUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [errorMsg, setErrorMsg] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    setErrorMsg('');
    try {
      const user = await registerUser({ ...values, role: 'client' });
      showToast('Client account created! Welcome to BriefReady.', 'success');
      navigate('/app/dashboard');
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Registration failed.');
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="br-card w-full max-w-md p-8">
        <div className="mb-6">
          <BrandLogo />
          <h1 className="text-2xl font-bold mt-4">Client Registration</h1>
          <p className="text-sm text-mutedOlive dark:text-[#A5AA9E] mt-1">
            Submit project ideas, review AI briefs, and track delivery.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-lg bg-[#FDF3EC] border border-mutedOrange/50 text-xs text-charcoal">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

          <div>
            <label className="br-label">Full Name</label>
            <input type="text" className="br-input" placeholder="Alex Rivera" {...register('full_name')} />
            {errors.full_name && <p className="text-xs text-mutedOrange mt-1">{errors.full_name.message}</p>}
          </div>
          <div>
            <label className="br-label">Work Email</label>
            <input type="email" className="br-input" placeholder="alex@studio.com" {...register('email')} />
            {errors.email && <p className="text-xs text-mutedOrange mt-1">{errors.email.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="br-label">Company</label>
              <input type="text" className="br-input" placeholder="Studio Co" {...register('company')} />
            </div>
            <div>
              <label className="br-label">Title</label>
              <input type="text" className="br-input" placeholder="Product Lead" {...register('job_title')} />
            </div>
          </div>
          <div>
            <label className="br-label">Password (min 8 chars)</label>
            <input type="password" className="br-input" placeholder="••••••••" {...register('password')} />
            {errors.password && <p className="text-xs text-mutedOrange mt-1">{errors.password.message}</p>}
          </div>
          <button type="submit" disabled={isSubmitting} className="br-btn-primary w-full">
            {isSubmitting ? 'Creating account...' : 'Create Client Account'}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-mutedOlive space-y-1.5">
          <p>
            Already have an account?{' '}
            <Link to="/login" className="text-emeraldAccent font-semibold hover:underline">
              Client Sign in
            </Link>
          </p>
          <p className="text-xs">
            Are you a developer?{' '}
            <Link to="/developer/register" className="text-emeraldAccent font-semibold hover:underline">
              Developer Registration
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setSubmittedMsg(data.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="br-card w-full max-w-md p-8">
        <BrandLogo />
        <h1 className="text-2xl font-bold mt-4">Reset your password</h1>
        <p className="text-sm text-mutedOlive mt-1 mb-5">
          Enter your email address and we will prepare password reset instructions.
        </p>
        {submittedMsg ? (
          <div className="p-4 rounded-lg bg-softLime/50 text-sm">{submittedMsg}</div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="br-label">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="br-input"
                placeholder="you@company.com"
              />
            </div>
            <button type="submit" disabled={loading} className="br-btn-primary w-full">
              {loading ? 'Sending...' : 'Send Reset Instructions'}
            </button>
          </form>
        )}
        <div className="mt-5 text-center">
          <Link to="/login" className="text-xs text-emeraldAccent hover:underline">
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
};
