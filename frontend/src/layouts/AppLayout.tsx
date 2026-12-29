import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard,
  FolderKanban,
  PlusCircle,
  Bell,
  History,
  UsersRound,
  Settings,
  UserCircle,
  LifeBuoy,
  User,
  LogOut,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  FileText,
  Sparkles,
  CheckSquare,
  HelpCircle,
  FileDown,
  ShieldCheck,
  CalendarRange,
  Kanban,
  GitCompare,
  DollarSign,
  Mic,
  Users,
  CopyCheck,
  GraduationCap,
  Send,
  Menu,
  Compass,
  Inbox,
  ListTodo,
  Flag,
  Clock,
  CheckCircle2,
  BarChart3,
  MessageSquare,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { DemoModeBanner } from '../components/DemoModeBanner';
import { ProjectStepper } from '../components/ProjectStepper';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { api } from '../services/api';

interface NavSection {
  title: string;
  items: Array<{
    to: string;
    label: string;
    icon: any;
    badge?: number;
  }>;
}

export const AppLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const { projectId } = useParams<{ projectId: string }>();

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await api.get('/notifications')).data,
  });

  const unreadCount = notifications.filter((n: any) => !n.is_read).length;
  const isDeveloper = user?.role === 'developer' || user?.role === 'owner' || user?.role === 'admin';

  const sections: NavSection[] = isDeveloper
    ? [
        {
          title: 'Workspace',
          items: [
            { to: '/developer/dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { to: '/app/available-projects', label: 'Available Requests', icon: Compass },
            { to: '/app/projects', label: 'My Projects', icon: FolderKanban },
            { to: '/app/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
            {
              to: projectId ? `/app/projects/${projectId}/messages` : '/app/messages',
              label: 'Messages',
              icon: MessageSquare,
            },
            { to: '/app/activity', label: 'Activity History', icon: History },
          ],
        },
        ...(projectId
          ? [
              {
                title: 'Requirement Engineering',
                items: [
                  { to: `/app/projects/${projectId}/analysis`, label: 'AI Analysis', icon: Sparkles },
                  { to: `/app/projects/${projectId}/classification`, label: 'Requirement Classification', icon: CheckSquare },
                  { to: `/app/projects/${projectId}/questions`, label: 'Client Questions', icon: HelpCircle },
                  { to: `/app/projects/${projectId}/brief`, label: 'Project Brief', icon: FileText },
                  { to: `/app/projects/${projectId}/pdf`, label: 'PDF Documents', icon: FileDown },
                  { to: `/app/projects/${projectId}/approvals`, label: 'Client Approval Tracking', icon: ShieldCheck },
                ],
              },
              {
                title: 'Project Development',
                items: [
                  { to: `/app/projects/${projectId}/planning`, label: 'Project Planning', icon: CalendarRange },
                  { to: `/app/projects/${projectId}/tasks`, label: 'Task Management', icon: ListTodo },
                  { to: `/app/projects/${projectId}/milestones`, label: 'Milestones', icon: Flag },
                  { to: `/app/projects/${projectId}/workspace`, label: 'Development Workspace', icon: Kanban },
                  { to: `/app/projects/${projectId}/scope-changes`, label: 'Scope Change Detector', icon: GitCompare },
                  { to: `/app/projects/${projectId}/budget`, label: 'Budget Estimator', icon: DollarSign },
                  { to: `/app/projects/${projectId}/time-tracking`, label: 'Time Tracking', icon: Clock },
                ],
              },
              {
                title: 'AI Tools',
                items: [
                  { to: `/app/projects/${projectId}/voice`, label: 'Voice-to-Requirement', icon: Mic },
                  { to: `/app/projects/${projectId}/meetings`, label: 'Meeting Assistant', icon: Users },
                  { to: `/app/projects/${projectId}/similarity`, label: 'Requirement Similarity', icon: CopyCheck },
                  { to: `/app/projects/${projectId}/learning-guide`, label: 'Learning Guide', icon: GraduationCap },
                ],
              },
            ]
          : [
              {
                title: 'Project Development',
                items: [
                  { to: '/app/tasks', label: 'Task Management', icon: ListTodo },
                  { to: '/app/milestones', label: 'Milestones', icon: Flag },
                ],
              },
            ]),
        {
          title: 'Delivery',
          items: [
            ...(projectId
              ? [{ to: `/app/projects/${projectId}/submission`, label: 'Final Submission', icon: Send }]
              : []),
            { to: '/app/completed-projects', label: 'Completed Projects', icon: CheckCircle2 },
            { to: '/app/reports', label: 'Project Reports', icon: BarChart3 },
          ],
        },
        {
          title: 'Account',
          items: [
            { to: '/app/profile', label: 'Developer Profile', icon: UserCircle },
            { to: '/app/settings', label: 'Settings', icon: Settings },
            { to: '/app/support', label: 'Help & Support', icon: LifeBuoy },
          ],
        },
      ]
    : [
        {
          title: 'Workspace',
          items: [
            { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { to: '/app/projects/new', label: 'Submit Project', icon: PlusCircle },
            { to: '/app/projects', label: 'My Projects', icon: FolderKanban },
            { to: '/app/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
            {
              to: projectId ? `/app/projects/${projectId}/messages` : '/app/messages',
              label: 'Messages',
              icon: MessageSquare,
            },
            { to: '/app/activity', label: 'Activity History', icon: History },
          ],
        },
        ...(projectId
          ? [
              {
                title: 'Project Review',
                items: [
                  { to: `/app/projects/${projectId}/analysis`, label: 'Analysis Review', icon: Sparkles },
                  { to: `/app/projects/${projectId}/questions`, label: 'Clarification Questions', icon: HelpCircle },
                  { to: `/app/projects/${projectId}/brief`, label: 'Project Brief', icon: FileText },
                  { to: `/app/projects/${projectId}/approvals`, label: 'Client Approval', icon: ShieldCheck },
                  { to: `/client/projects/${projectId}/progress`, label: 'Project Progress', icon: CalendarRange },
                  { to: `/app/projects/${projectId}/scope-changes`, label: 'Scope Change Requests', icon: GitCompare },
                  { to: `/app/projects/${projectId}/submission`, label: 'Final Delivery', icon: Send },
                ],
              },
            ]
          : []),
        {
          title: 'Account',
          items: [
            { to: '/app/profile', label: 'My Profile', icon: UserCircle },
            { to: '/app/settings', label: 'Settings', icon: Settings },
            { to: '/app/support', label: 'Help & Support', icon: LifeBuoy },
          ],
        },
      ];

  const pathParts = location.pathname.split('/').filter(Boolean);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
      isActive
        ? 'bg-emeraldAccent text-white shadow-sm'
        : 'text-mutedOlive hover:bg-ivory hover:text-charcoal dark:text-[#B5BAAD] dark:hover:bg-[#323931]'
    }`;

  return (
    <div className="min-h-screen flex bg-ivory text-charcoal dark:bg-darkBg dark:text-[#F2F2EC]">
      {/* Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r border-warmBorder bg-white dark:bg-darkSurface dark:border-[#3A4238] transition-all duration-200 shrink-0 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-warmBorder dark:border-[#3A4238]">
          {!collapsed && (
            <Link to={isDeveloper ? '/developer/dashboard' : '/app/dashboard'}>
              <BrandLogo size="sm" />
            </Link>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-1.5 rounded-lg hover:bg-ivory dark:hover:bg-[#323931] text-mutedOlive"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-4">
          {sections.map((section, sIdx) => (
            <div
              key={section.title}
              className={`space-y-1 ${sIdx > 0 ? 'pt-3 border-t border-warmBorder dark:border-[#3A4238]' : ''}`}
            >
              {!collapsed && (
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-mutedOlive mb-1.5">
                  {section.title}
                </p>
              )}
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink key={item.to} to={item.to} end className={navLinkClass}>
                    {({ isActive }) => (
                      <>
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-4 h-4 shrink-0" />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </span>
                        {!collapsed && item.badge ? (
                          <span
                            className={`px-1.5 py-0.5 text-[10px] rounded-full font-semibold ${
                              isActive ? 'bg-white text-emeraldAccent' : 'bg-mutedOrange text-white'
                            }`}
                          >
                            {item.badge}
                          </span>
                        ) : null}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-16 border-b border-warmBorder bg-white/90 backdrop-blur-sm dark:bg-darkSurface/90 dark:border-[#3A4238] px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              className="lg:hidden p-2 rounded-lg border border-warmBorder dark:border-[#3A4238]"
              onClick={() => setMobileMenu(!mobileMenu)}
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="px-2 py-0.5 rounded bg-softLime/80 text-charcoal text-[11px] font-bold uppercase tracking-wider shrink-0">
              {isDeveloper ? 'Developer Portal' : 'Client Portal'}
            </span>
            <nav className="hidden sm:flex items-center gap-1.5 text-xs text-mutedOlive truncate">
              {pathParts.slice(1).map((part, idx) => (
                <React.Fragment key={idx}>
                  <span>/</span>
                  <span className="capitalize truncate max-w-[140px]">{part}</span>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:block">
              <DemoModeBanner />
            </div>

            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-warmBorder hover:bg-ivory dark:border-[#3A4238] dark:hover:bg-[#323931]"
              aria-label="Toggle theme"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <Link
              to="/app/notifications"
              className="relative p-2 rounded-lg border border-warmBorder hover:bg-ivory dark:border-[#3A4238] dark:hover:bg-[#323931]"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-mutedOrange text-white text-[10px] flex items-center justify-center font-bold">
                  {unreadCount}
                </span>
              )}
            </Link>

            <div className="relative">
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-lg border border-warmBorder hover:bg-ivory dark:border-[#3A4238] dark:hover:bg-[#323931]"
              >
                <div className="w-7 h-7 rounded-full bg-emeraldAccent text-white text-xs font-bold flex items-center justify-center">
                  {user?.full_name?.charAt(0).toUpperCase() || 'U'}
                </div>
                <span className="hidden sm:inline text-sm font-medium max-w-[120px] truncate">
                  {user?.full_name}
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-52 br-card py-1.5 shadow-lg z-50">
                  <div className="px-3.5 py-2 border-b border-warmBorder dark:border-[#3A4238]">
                    <p className="text-sm font-semibold truncate">{user?.full_name}</p>
                    <p className="text-xs text-mutedOlive truncate">{user?.email}</p>
                    <p className="text-[11px] font-bold uppercase text-emeraldAccent mt-0.5">{user?.role}</p>
                  </div>
                  <Link
                    to="/app/profile"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2 text-sm hover:bg-ivory dark:hover:bg-[#323931]"
                  >
                    <User className="w-4 h-4" /> Profile & Account
                  </Link>
                  <Link
                    to="/app/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2 text-sm hover:bg-ivory dark:hover:bg-[#323931]"
                  >
                    <Settings className="w-4 h-4" /> Settings
                  </Link>
                  <Link
                    to="/app/support"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2 text-sm hover:bg-ivory dark:hover:bg-[#323931]"
                  >
                    <LifeBuoy className="w-4 h-4" /> Help & Support
                  </Link>
                  <button
                    onClick={() => {
                      logout();
                      navigate(isDeveloper ? '/developer/login' : '/login');
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-sm text-mutedOrange hover:bg-ivory dark:hover:bg-[#323931]"
                  >
                    <LogOut className="w-4 h-4" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenu && (
          <div className="lg:hidden border-b border-warmBorder bg-white dark:bg-darkSurface p-4 space-y-3 max-h-[70vh] overflow-y-auto">
            {sections.map((section) => (
              <div key={section.title} className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-mutedOlive">{section.title}</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {section.items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end
                      onClick={() => setMobileMenu(false)}
                      className={({ isActive }) =>
                        `px-2.5 py-1.5 rounded text-xs font-medium truncate ${
                          isActive ? 'bg-emeraldAccent text-white' : 'bg-ivory dark:bg-[#222721]'
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-fade-in">
          <ProjectStepper />
          <Outlet />
        </main>
      </div>
    </div>
  );
};
