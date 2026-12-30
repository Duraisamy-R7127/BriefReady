import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Gauge } from 'lucide-react';
import { api } from '../services/api';

interface ReadinessData {
  total_requirements: number;
  confirmed_count: number;
  unclear_count: number;
  missing_count: number;
  critical_pending_questions: number;
  readiness_percentage: number;
  readiness_label: string;
}

export const ReadinessMeter: React.FC<{ projectId: string }> = ({ projectId }) => {
  const { data, isLoading } = useQuery<ReadinessData>({
    queryKey: ['readiness', projectId],
    queryFn: async () => (await api.get(`/requirements/${projectId}/readiness`)).data,
    enabled: !!projectId,
  });

  if (isLoading || !data) {
    return <div className="br-card p-5 h-28 animate-pulse" />;
  }

  const pct = data.readiness_percentage;
  const barColor =
    pct >= 70 ? 'bg-emeraldAccent' : pct >= 40 ? 'bg-mutedOrange' : 'bg-[#C45B3B]';

  return (
    <div className="br-card p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Gauge className="w-5 h-5 text-emeraldAccent" />
          <div>
            <h3 className="text-sm font-bold">Requirement Readiness Meter</h3>
            <p className="text-[11px] text-mutedOlive">
              Measures requirement clarity before development (not project completion)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-2xl font-extrabold text-emeraldAccent">{pct}%</span>
          <span className="px-2.5 py-0.5 rounded-full bg-softLime/80 text-charcoal text-xs font-semibold">
            {data.readiness_label}
          </span>
        </div>
      </div>

      <div className="w-full h-2.5 rounded-full bg-ivory dark:bg-[#222721] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-1">
        <div className="p-2 rounded-lg bg-ivory dark:bg-[#222721]">
          <span className="text-mutedOlive block">Confirmed</span>
          <strong className="text-emeraldAccent text-sm">{data.confirmed_count}</strong>
        </div>
        <div className="p-2 rounded-lg bg-ivory dark:bg-[#222721]">
          <span className="text-mutedOlive block">Unclear</span>
          <strong className="text-mutedOrange text-sm">{data.unclear_count}</strong>
        </div>
        <div className="p-2 rounded-lg bg-ivory dark:bg-[#222721]">
          <span className="text-mutedOlive block">Missing</span>
          <strong className="text-[#C45B3B] text-sm">{data.missing_count}</strong>
        </div>
        <div className="p-2 rounded-lg bg-ivory dark:bg-[#222721]">
          <span className="text-mutedOlive block">Critical Questions</span>
          <strong className="text-sm">{data.critical_pending_questions}</strong>
        </div>
      </div>

      {data.critical_pending_questions > 0 && (
        <div className="flex items-center gap-2 text-xs text-mutedOrange bg-[#FDF3EC] dark:bg-[#342921] px-3 py-2 rounded-lg">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            {data.critical_pending_questions} unresolved critical question(s) must be answered before final sign-off.
          </span>
        </div>
      )}
      {data.total_requirements > 0 && data.critical_pending_questions === 0 && pct >= 90 && (
        <div className="flex items-center gap-2 text-xs text-emeraldAccent">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Requirements are clearly defined and ready for brief review.</span>
        </div>
      )}
    </div>
  );
};
