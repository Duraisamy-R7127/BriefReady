import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Send, Upload, Download, CheckCheck, Bell, Save, Lock, LogOut, Settings as SettingsIcon } from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';

export const FinalSubmissionPortalPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { user } = useAuth();
  const isDeveloper = user?.role === 'developer' || user?.role === 'owner' || user?.role === 'admin';
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [clientFeedback, setClientFeedback] = useState('');

  const { data: sub } = useQuery({
    queryKey: ['submission', projectId],
    queryFn: async () => (await api.get(`/submissions/${projectId}`)).data,
  });

  const [form, setForm] = useState({
    live_website_url: '',
    github_repo_url: '',
    demo_video_url: '',
    documentation_url: '',
    submission_notes: '',
  });

  useEffect(() => {
    if (sub) {
      setForm({
        live_website_url: sub.live_website_url || '',
        github_repo_url: sub.github_repo_url || '',
        demo_video_url: sub.demo_video_url || '',
        documentation_url: sub.documentation_url || '',
        submission_notes: sub.submission_notes || '',
      });
    }
  }, [sub]);

  const saveMutation = useMutation({
    mutationFn: async () => (await api.put(`/submissions/${projectId}`, { ...form, team_details: [] })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['submission', projectId] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      showToast('Final project submission saved & project marked completed!', 'success');
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Validation failed.', 'error'),
  });

  const uploadFile = async (kind: 'source_zip' | 'project_pdf' | 'ppt', file?: File) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      await api.post(`/submissions/${projectId}/upload?file_kind=${kind}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      queryClient.invalidateQueries({ queryKey: ['submission', projectId] });
      showToast(`Uploaded ${file.name}.`, 'success');
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Upload failed.', 'error');
    }
  };

  const downloadFile = async (kind: 'source_zip' | 'project_pdf' | 'ppt', defaultName: string) => {
    try {
      const res = await api.get(`/submissions/${projectId}/download/${kind}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = defaultName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Download failed.', 'error');
    }
  };

  const clientDecisionMutation = useMutation({
    mutationFn: async (decision: 'accepted' | 'corrections_requested') =>
      (await api.post(`/submissions/${projectId}/client-decision`, { decision, feedback: clientFeedback })).data,
    onSuccess: (_, decision) => {
      setClientFeedback('');
      queryClient.invalidateQueries({ queryKey: ['submission', projectId] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      showToast(
        decision === 'accepted' ? 'Final delivery accepted! Project completed.' : 'Corrections requested from developer.',
        'success'
      );
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Action failed.', 'error'),
  });

  if (!isDeveloper) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Final Delivery Review</h1>
          <p className="text-sm text-mutedOlive">
            Review the developer's final deliverables, download project files, and accept delivery or request corrections.
          </p>
        </div>

        {!sub ? (
          <div className="br-card p-8 text-center text-sm text-mutedOlive">
            Final deliverables have not been submitted by the developer yet.
          </div>
        ) : (
          <div className="br-card p-6 space-y-5">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-softLime text-charcoal text-xs font-semibold uppercase">
                Delivery Status: {(sub.client_status || 'pending_review').replace('_', ' ')}
              </span>
              {sub.submitted_at && (
                <span className="text-xs text-mutedOlive">Submitted: {new Date(sub.submitted_at).toLocaleString()}</span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {sub.live_website_url && (
                <a href={sub.live_website_url} target="_blank" rel="noreferrer" className="p-3 rounded-lg bg-ivory dark:bg-[#222721] text-emeraldAccent font-medium hover:underline">
                  Live Website: {sub.live_website_url}
                </a>
              )}
              {sub.github_repo_url && (
                <a href={sub.github_repo_url} target="_blank" rel="noreferrer" className="p-3 rounded-lg bg-ivory dark:bg-[#222721] text-emeraldAccent font-medium hover:underline">
                  GitHub Repo: {sub.github_repo_url}
                </a>
              )}
              {sub.demo_video_url && (
                <a href={sub.demo_video_url} target="_blank" rel="noreferrer" className="p-3 rounded-lg bg-ivory dark:bg-[#222721] text-emeraldAccent font-medium hover:underline">
                  Demo Video: {sub.demo_video_url}
                </a>
              )}
              {sub.documentation_url && (
                <a href={sub.documentation_url} target="_blank" rel="noreferrer" className="p-3 rounded-lg bg-ivory dark:bg-[#222721] text-emeraldAccent font-medium hover:underline">
                  Documentation: {sub.documentation_url}
                </a>
              )}
            </div>

            {sub.submission_notes && (
              <div className="p-3.5 rounded-lg bg-ivory dark:bg-[#222721] text-sm">
                <strong>Developer Notes:</strong> {sub.submission_notes}
              </div>
            )}

            {(sub.source_zip_path || sub.project_pdf_path || sub.ppt_path) && (
              <div className="flex flex-wrap gap-2">
                {sub.source_zip_path && (
                  <button
                    type="button"
                    onClick={() => downloadFile('source_zip', 'source-code.zip')}
                    className="br-btn-secondary text-xs"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Source (.zip)
                  </button>
                )}
                {sub.project_pdf_path && (
                  <button
                    type="button"
                    onClick={() => downloadFile('project_pdf', 'project-report.pdf')}
                    className="br-btn-secondary text-xs"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Report (.pdf)
                  </button>
                )}
                {sub.ppt_path && (
                  <button
                    type="button"
                    onClick={() => downloadFile('ppt', 'presentation.pptx')}
                    className="br-btn-secondary text-xs"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Presentation
                  </button>
                )}
              </div>
            )}

            <div className="space-y-3 pt-2 border-t border-warmBorder dark:border-[#3A4238]">
              <textarea
                rows={2}
                className="br-input"
                placeholder="Optional feedback or correction details..."
                value={clientFeedback}
                onChange={(e) => setClientFeedback(e.target.value)}
              />
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => clientDecisionMutation.mutate('accepted')}
                  disabled={clientDecisionMutation.isPending}
                  className="br-btn-primary"
                >
                  <CheckCheck className="w-4 h-4" /> Accept Final Delivery
                </button>
                <button
                  onClick={() => clientDecisionMutation.mutate('corrections_requested')}
                  disabled={clientDecisionMutation.isPending}
                  className="br-btn-accent"
                >
                  Request Corrections
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Final Project Submission Portal</h1>
        <p className="text-sm text-mutedOlive">
          Submit live links, source archives, presentation decks, and documentation for final client handover.
        </p>
      </div>

      <div className="br-card p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="br-label">Live Website URL</label>
            <input
              type="url"
              className="br-input"
              placeholder="https://your-app.vercel.app"
              value={form.live_website_url}
              onChange={(e) => setForm({ ...form, live_website_url: e.target.value })}
            />
          </div>
          <div>
            <label className="br-label">GitHub Repository URL</label>
            <input
              type="url"
              className="br-input"
              placeholder="https://github.com/org/repo"
              value={form.github_repo_url}
              onChange={(e) => setForm({ ...form, github_repo_url: e.target.value })}
            />
          </div>
          <div>
            <label className="br-label">Demo Video URL</label>
            <input
              type="url"
              className="br-input"
              placeholder="https://youtu.be/..."
              value={form.demo_video_url}
              onChange={(e) => setForm({ ...form, demo_video_url: e.target.value })}
            />
          </div>
          <div>
            <label className="br-label">Documentation URL</label>
            <input
              type="url"
              className="br-input"
              placeholder="https://docs.example.com"
              value={form.documentation_url}
              onChange={(e) => setForm({ ...form, documentation_url: e.target.value })}
            />
          </div>
        </div>

        <div>
          <label className="br-label">Handover Notes</label>
          <textarea
            rows={3}
            className="br-input"
            placeholder="Deployment credentials instructions, admin setup notes..."
            value={form.submission_notes}
            onChange={(e) => setForm({ ...form, submission_notes: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          {(
            [
              ['source_zip', 'Source Code (.zip)', sub?.source_zip_path],
              ['project_pdf', 'Project Report (.pdf)', sub?.project_pdf_path],
              ['ppt', 'Presentation (.ppt/.pptx)', sub?.ppt_path],
            ] as const
          ).map(([kind, label, existingPath]) => (
            <div key={kind} className="p-3 rounded-lg border border-warmBorder dark:border-[#3A4238] space-y-2">
              <p className="text-xs font-semibold">{label}</p>
              <label className="br-btn-secondary w-full text-xs cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Upload
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => uploadFile(kind, e.target.files?.[0])}
                />
              </label>
              {existingPath && (
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      kind,
                      kind === 'source_zip' ? 'source-code.zip' : kind === 'project_pdf' ? 'project-report.pdf' : 'presentation.pptx'
                    )
                  }
                  className="text-xs text-emeraldAccent inline-flex items-center gap-1 hover:underline"
                >
                  <Download className="w-3 h-3" /> Download Uploaded
                </button>
              )}
            </div>
          ))}
        </div>

        <button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} className="br-btn-primary">
          <Send className="w-4 h-4" /> Submit Final Deliverables
        </button>
      </div>
    </div>
  );
};

export const NotificationsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await api.get('/notifications')).data,
  });

  const markAll = useMutation({
    mutationFn: async () => api.post('/notifications/read-all'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Notifications</h1>
        <button onClick={() => markAll.mutate()} className="br-btn-secondary text-xs">
          <CheckCheck className="w-4 h-4" /> Mark All Read
        </button>
      </div>

      {isLoading ? (
        <div className="br-card h-32 animate-pulse" />
      ) : notifications.length === 0 ? (
        <div className="br-card p-8 text-center text-sm text-mutedOlive">
          <Bell className="w-8 h-8 mx-auto mb-2 text-emeraldAccent" />
          No notifications yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n: any) => (
            <div
              key={n.id}
              className={`br-card p-4 flex items-start justify-between gap-4 ${
                !n.is_read ? 'border-l-4 border-l-emeraldAccent' : 'opacity-80'
              }`}
            >
              <div>
                <h3 className="font-semibold text-sm">{n.title}</h3>
                <p className="text-xs text-mutedOlive mt-0.5">{n.message}</p>
              </div>
              <span className="text-[11px] text-mutedOlive shrink-0">
                {new Date(n.created_at).toLocaleDateString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const SettingsAndProfilePage: React.FC<{ mode: 'settings' | 'profile' }> = ({ mode }) => {
  const { user, refreshUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [company, setCompany] = useState(user?.company || '');
  const [jobTitle, setJobTitle] = useState(user?.job_title || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [skillsText, setSkillsText] = useState((user?.skills || []).join(', '));
  const [experienceLevel, setExperienceLevel] = useState(user?.experience_level || 'intermediate');
  const [portfolioUrl, setPortfolioUrl] = useState(user?.portfolio_url || '');
  const [githubUrl, setGithubUrl] = useState(user?.github_url || '');
  const [linkedinUrl, setLinkedinUrl] = useState(user?.linkedin_url || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [emailNotifs, setEmailNotifs] = useState(user?.email_notifications ?? true);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || '');
      setEmail(user.email || '');
      setCompany(user.company || '');
      setJobTitle(user.job_title || '');
      setPhone(user.phone || '');
      setSkillsText((user.skills || []).join(', '));
      setExperienceLevel(user.experience_level || 'intermediate');
      setPortfolioUrl(user.portfolio_url || '');
      setGithubUrl(user.github_url || '');
      setLinkedinUrl(user.linkedin_url || '');
      setBio(user.bio || '');
      setEmailNotifs(user.email_notifications ?? true);
    }
  }, [user]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.patch('/auth/me', {
        full_name: fullName,
        email,
        company,
        job_title: jobTitle,
        phone,
        skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        experience_level: experienceLevel,
        portfolio_url: portfolioUrl,
        github_url: githubUrl,
        linkedin_url: linkedinUrl,
        bio,
        theme_preference: theme,
        email_notifications: emailNotifs,
      });
      await refreshUser();
      showToast('Profile & preferences saved.', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Failed to update profile.', 'error');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast('New password must be at least 8 characters.', 'error');
      return;
    }
    try {
      await api.post('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      showToast('Password updated successfully.', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.detail || 'Could not change password.', 'error');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{mode === 'settings' ? 'Workspace Settings' : 'Profile & Account'}</h1>
          <p className="text-sm text-mutedOlive">
            Manage your personal details, security credentials, and workspace preferences.
          </p>
        </div>
        {mode === 'profile' && (
          <div className="flex gap-2">
            <Link to="/app/settings" className="br-btn-secondary text-xs">
              <SettingsIcon className="w-3.5 h-3.5" /> Account Settings
            </Link>
            <button
              onClick={() => {
                logout();
                navigate('/login');
              }}
              className="br-btn-accent text-xs"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        )}
      </div>

      <form onSubmit={saveProfile} className="br-card p-6 space-y-4">
        <h2 className="text-base font-bold">Profile Information</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="br-label">Full Name</label>
            <input type="text" className="br-input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div>
            <label className="br-label">Email Address</label>
            <input type="email" className="br-input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="br-label">Company</label>
            <input type="text" className="br-input" value={company} onChange={(e) => setCompany(e.target.value)} />
          </div>
          <div>
            <label className="br-label">Job Title</label>
            <input type="text" className="br-input" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
          </div>
          <div>
            <label className="br-label">Phone</label>
            <input type="text" className="br-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <label className="br-label">Experience Level</label>
            <select className="br-input" value={experienceLevel} onChange={(e) => setExperienceLevel(e.target.value)}>
              <option value="junior">Junior</option>
              <option value="intermediate">Intermediate</option>
              <option value="senior">Senior</option>
              <option value="architect">Architect</option>
            </select>
          </div>
        </div>

        {(user?.role === 'developer' || user?.role === 'owner') && (
          <div className="space-y-4 pt-2 border-t border-warmBorder dark:border-[#3A4238]">
            <div>
              <label className="br-label">Skills (comma-separated)</label>
              <input type="text" className="br-input" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="br-label">GitHub URL</label>
                <input type="url" className="br-input" placeholder="https://github.com/..." value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} />
              </div>
              <div>
                <label className="br-label">Portfolio URL</label>
                <input type="url" className="br-input" placeholder="https://..." value={portfolioUrl} onChange={(e) => setPortfolioUrl(e.target.value)} />
              </div>
              <div>
                <label className="br-label">LinkedIn URL</label>
                <input type="url" className="br-input" placeholder="https://linkedin.com/..." value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="br-label">Developer Bio</label>
              <textarea rows={2} className="br-input" value={bio} onChange={(e) => setBio(e.target.value)} />
            </div>
          </div>
        )}

        <div>
          <label className="br-label">Appearance</label>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={theme === 'light' ? 'br-btn-primary text-xs' : 'br-btn-secondary text-xs'}
            >
              Warm Ivory (Light)
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={theme === 'dark' ? 'br-btn-primary text-xs' : 'br-btn-secondary text-xs'}
            >
              Forest Charcoal (Dark)
            </button>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={emailNotifs}
            onChange={(e) => setEmailNotifs(e.target.checked)}
          />
          Receive email notifications for client approvals and milestones
        </label>

        <button type="submit" className="br-btn-primary">
          <Save className="w-4 h-4" /> Save Profile Changes
        </button>
      </form>

      {mode === 'profile' && (
        <form onSubmit={handlePasswordChange} className="br-card p-6 space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Lock className="w-4 h-4 text-emeraldAccent" /> Change Password
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="br-label">Current Password</label>
              <input
                type="password"
                required
                className="br-input"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div>
              <label className="br-label">New Password (min 8 chars)</label>
              <input
                type="password"
                required
                className="br-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
          </div>
          <button type="submit" className="br-btn-secondary">
            <Lock className="w-4 h-4" /> Update Password
          </button>
        </form>
      )}
    </div>
  );
};
