import React, { useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { Menu, X, Sun, Moon } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';

export const PublicLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-ivory text-charcoal dark:bg-darkBg dark:text-[#F2F2EC]">
      <header className="sticky top-0 z-40 border-b border-warmBorder bg-ivory/95 backdrop-blur-sm dark:bg-darkBg/95 dark:border-[#3A4238]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" aria-label="BriefReady Home">
            <BrandLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-mutedOlive dark:text-[#B5BAAD]">
            <Link to="/features" className="hover:text-charcoal dark:hover:text-white transition-colors">
              Features
            </Link>
            <Link to="/how-it-works" className="hover:text-charcoal dark:hover:text-white transition-colors">
              How It Works
            </Link>
            <Link to="/pricing" className="hover:text-charcoal dark:hover:text-white transition-colors">
              Pricing
            </Link>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-warmBorder hover:bg-white dark:border-[#3A4238] dark:hover:bg-darkSurface"
              aria-label="Toggle theme"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            {user ? (
              <Link to="/app/dashboard" className="br-btn-primary">
                Open Workspace
              </Link>
            ) : (
              <>
                <Link to="/login" className="br-btn-secondary">
                  Sign In
                </Link>
                <Link to="/register" className="br-btn-primary">
                  Start Your Project
                </Link>
              </>
            )}
          </div>

          <button
            className="md:hidden p-2 rounded-lg border border-warmBorder dark:border-[#3A4238]"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-warmBorder bg-white dark:bg-darkSurface dark:border-[#3A4238] px-4 py-4 space-y-3">
            <Link to="/features" className="block text-sm font-medium" onClick={() => setMobileOpen(false)}>
              Features
            </Link>
            <Link to="/how-it-works" className="block text-sm font-medium" onClick={() => setMobileOpen(false)}>
              How It Works
            </Link>
            <Link to="/pricing" className="block text-sm font-medium" onClick={() => setMobileOpen(false)}>
              Pricing
            </Link>
            <div className="pt-2 flex gap-2">
              <Link to="/login" className="br-btn-secondary flex-1" onClick={() => setMobileOpen(false)}>
                Sign In
              </Link>
              <Link to="/register" className="br-btn-primary flex-1" onClick={() => setMobileOpen(false)}>
                Start
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-warmBorder bg-white dark:bg-darkSurface dark:border-[#3A4238] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="col-span-1 md:col-span-2">
            <BrandLogo />
            <p className="mt-3 text-sm text-mutedOlive dark:text-[#A5AA9E] max-w-md">
              From Client Ideas to Successful Project Delivery. BriefReady turns ambiguous client requests into structured briefs, approved plans, and guided delivery.
            </p>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-mutedOlive mb-3">Platform</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/features" className="hover:text-emeraldAccent">Features</Link></li>
              <li><Link to="/how-it-works" className="hover:text-emeraldAccent">How It Works</Link></li>
              <li><Link to="/pricing" className="hover:text-emeraldAccent">Pricing</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-mutedOlive mb-3">Legal</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/privacy" className="hover:text-emeraldAccent">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-emeraldAccent">Terms & Conditions</Link></li>
            </ul>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 pt-6 border-t border-warmBorder dark:border-[#3A4238] text-xs text-mutedOlive flex flex-wrap justify-between gap-2">
          <span>© {new Date().getFullYear()} BriefReady. All rights reserved.</span>
          <span>Built with FastAPI, React, TypeScript & Gemini AI.</span>
        </div>
      </footer>
    </div>
  );
};
