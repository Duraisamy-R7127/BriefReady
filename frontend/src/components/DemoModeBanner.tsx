import React from 'react';
import { Sparkles, AlertTriangle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export const DemoModeBanner: React.FC<{ mode?: string }> = ({ mode }) => {
  const { aiMode } = useAuth();
  const effectiveMode = mode || aiMode;

  if (effectiveMode === 'gemini') {
    return (
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-softLime/70 text-charcoal text-xs font-medium dark:bg-emeraldAccent/25 dark:text-softLime">
        <Sparkles className="w-3.5 h-3.5 text-emeraldAccent" />
        Live Gemini AI
      </div>
    );
  }

  const isConfiguredButFallback = aiMode === 'gemini' && effectiveMode === 'demo';

  return (
    <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg bg-[#FDF3EC] border border-mutedOrange/40 text-xs text-charcoal dark:bg-[#342921] dark:text-[#F2F2EC]">
      <AlertTriangle className="w-4 h-4 text-mutedOrange shrink-0" />
      <span>
        {isConfiguredButFallback ? (
          <>
            <strong>Demo AI Mode (Fallback):</strong> <code className="px-1 py-0.5 rounded bg-black/5 dark:bg-white/10">GEMINI_API_KEY</code> is set, but the live Gemini API call failed (check key validity, model, or quota in Render logs). Deterministic demo output is shown instead.
          </>
        ) : (
          <>
            <strong>Demo AI Mode:</strong> <code className="px-1 py-0.5 rounded bg-black/5 dark:bg-white/10">GEMINI_API_KEY</code> is not configured on the backend. Deterministic structured demo outputs are shown and persisted so you can test every workflow.
          </>
        )}
      </span>
    </div>
  );
};
