import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UsersRound, UserPlus, Trash2, AlertTriangle, Shield } from 'lucide-react';
import { api } from '../../services/api';
import { Project } from '../../types';
import { useToast } from '../../contexts/ToastContext';
import { EmptyState } from '../../components/EmptyState';

export const TeamManagementPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'owner' | 'developer' | 'client' | 'viewer'>('developer');

  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ['projects'],
    queryFn: async () => (await api.get('/projects')).data,
  });

  useEffect(() => {
    if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects, selectedProjectId]);

  const { data: teamData, isLoading: teamLoading } = useQuery({
    queryKey: ['project-team', selectedProjectId],
    queryFn: async () => (await api.get(`/workspace/teams/${selectedProjectId}`)).data,
    enabled: !!selectedProjectId,
  });

  const inviteMutation = useMutation({
    mutationFn: async () =>
      (await api.post(`/workspace/teams/${selectedProjectId}/invite`, { email: inviteEmail, role: inviteRole })).data,
    onSuccess: (res) => {
      setInviteEmail('');
      queryClient.invalidateQueries({ queryKey: ['project-team', selectedProjectId] });
      if (res.status === 'added_existing_user' || res.status === 'updated_existing_member') {
        showToast(`User added/updated on project team as ${res.role}.`, 'success');
      } else {
        showToast('Pending invitation saved (email delivery not configured).', 'info');
      }
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Could not invite member.', 'error'),
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ memberId, role }: { memberId: string; role: string }) =>
      api.patch(`/workspace/teams/${selectedProjectId}/members/${memberId}`, { role }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-team', selectedProjectId] });
      showToast('Member role updated.', 'success');
    },
    onError: (err: any) => showToast(err.response?.data?.detail || 'Role update failed.', 'error'),
  });

  const removeMemberMutation = useMutation({
    mutationFn: async (memberId: string) =>
      api.delete(`/workspace/teams/${selectedProjectId}/members/${memberId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-team', selectedProjectId] });
      showToast('Team member removed.', 'info');
    },
  });

  const revokeInviteMutation = useMutation({
    mutationFn: async (inviteId: string) =>
      api.delete(`/workspace/teams/${selectedProjectId}/invitations/${inviteId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-team', selectedProjectId] });
      showToast('Invitation revoked.', 'info');
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Team Management</h1>
          <p className="text-sm text-mutedOlive dark:text-[#A5AA9E]">
            Manage project collaborators, assign roles (Owner, Developer, Client, Viewer), and track invitations.
          </p>
        </div>

        {projects.length > 0 && (
          <select
            className="br-input sm:w-64"
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        )}
      </div>

      {projectsLoading ? (
        <div className="br-card h-40 animate-pulse" />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          title="No projects available"
          description="Create a project first to build and manage a project team."
        />
      ) : (
        <>
          <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-[#FDF3EC] border border-mutedOrange/40 text-xs text-charcoal dark:bg-[#342921] dark:text-[#F2F2EC]">
            <AlertTriangle className="w-4 h-4 text-mutedOrange shrink-0" />
            <span>
              <strong>Email Invitations Status:</strong> Outbound SMTP/email sending is not configured. Inviting an existing registered user adds them immediately; otherwise a pending invitation record is saved in the database.
            </span>
          </div>

          {teamData?.is_owner && (
            <div className="br-card p-6 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="br-label">Invite Member by Email</label>
                <input
                  type="email"
                  className="br-input"
                  placeholder="teammate@company.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
              </div>
              <div>
                <label className="br-label">Role</label>
                <select
                  className="br-input"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as any)}
                >
                  <option value="owner">Owner</option>
                  <option value="developer">Developer</option>
                  <option value="client">Client</option>
                  <option value="viewer">Viewer</option>
                </select>
              </div>
              <button
                disabled={!inviteEmail.trim() || inviteMutation.isPending}
                onClick={() => inviteMutation.mutate()}
                className="br-btn-primary"
              >
                <UserPlus className="w-4 h-4" /> Invite Member
              </button>
            </div>
          )}

          {teamLoading ? (
            <div className="br-card h-40 animate-pulse" />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 br-card p-6 space-y-4">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Shield className="w-4 h-4 text-emeraldAccent" /> Team Members ({teamData?.members?.length || 0})
                </h2>
                <div className="space-y-3">
                  {(teamData?.members || []).map((m: any) => (
                    <div
                      key={m.id}
                      className="p-3.5 rounded-lg bg-ivory dark:bg-[#222721] flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-semibold text-sm">{m.full_name}</p>
                        <p className="text-xs text-mutedOlive">{m.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {teamData?.is_owner && m.role !== 'owner' ? (
                          <>
                            <select
                              className="br-input py-1.5 text-xs w-28"
                              value={m.role}
                              onChange={(e) => updateRoleMutation.mutate({ memberId: m.id, role: e.target.value })}
                            >
                              <option value="developer">Developer</option>
                              <option value="client">Client</option>
                              <option value="viewer">Viewer</option>
                              <option value="owner">Owner</option>
                            </select>
                            <button
                              onClick={() => removeMemberMutation.mutate(m.id)}
                              className="p-1.5 text-mutedOlive hover:text-mutedOrange"
                              title="Remove member"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-softLime text-charcoal text-xs font-semibold capitalize">
                            {m.role}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 br-card p-6 space-y-4">
                <h2 className="text-lg font-bold">Pending Invitations</h2>
                {(teamData?.invitations || []).length === 0 ? (
                  <p className="text-sm text-mutedOlive">No pending invitations for this project.</p>
                ) : (
                  <div className="space-y-3">
                    {teamData.invitations.map((inv: any) => (
                      <div
                        key={inv.id}
                        className="p-3.5 rounded-lg bg-ivory dark:bg-[#222721] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{inv.email}</p>
                          <p className="text-xs text-mutedOlive capitalize">
                            {inv.role} • {inv.status}
                          </p>
                        </div>
                        {teamData?.is_owner && (
                          <button
                            onClick={() => revokeInviteMutation.mutate(inv.id)}
                            className="p-1.5 text-mutedOlive hover:text-mutedOrange shrink-0"
                            title="Revoke invitation"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
