import { AlertTriangle, CheckCircle2, Clock, Plus, TrendingDown } from 'lucide-react';
import { SessionFormPrefill, SmartAlert } from '../types';

interface SmartAlertsPanelProps {
  alerts: SmartAlert[];
  onQuickLog: (prefill?: SessionFormPrefill) => void;
}

export function SmartAlertsPanel({ alerts, onQuickLog }: SmartAlertsPanelProps) {
  if (alerts.length === 0) return null;

  return (
    <section
      aria-label="Smart Alerts"
      className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
    >
      <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-100">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">Smart Alerts</h2>
          <span className="text-xs text-slate-400" aria-hidden="true">
            ·
          </span>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {alerts.length} active
          </span>
        </div>
        <span className="text-xs text-slate-500 hidden sm:inline">
          Updates live as you log sessions
        </span>
      </div>

      <ul className="divide-y divide-slate-100">
        {alerts.map((alert) => {
          const isGoalMet = alert.type === 'goal_achieved';
          const isLowConf = alert.type === 'low_confidence';
          const isInactivity = alert.type === 'inactivity';

          const iconWrapClass = isGoalMet
            ? 'text-emerald-600 bg-emerald-50'
            : isLowConf
              ? 'text-rose-600 bg-rose-50'
              : 'text-amber-600 bg-amber-50';

          const labelClass = isGoalMet
            ? 'text-emerald-700'
            : isLowConf
              ? 'text-rose-700'
              : 'text-amber-700';

          const Icon = isGoalMet
            ? CheckCircle2
            : isLowConf
              ? TrendingDown
              : isInactivity
                ? Clock
                : AlertTriangle;

          return (
            <li
              key={alert.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70 transition-colors"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconWrapClass}`}
                  aria-hidden="true"
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs mb-0.5">
                    <span className={`font-semibold ${labelClass}`}>{alert.categoryLabel}</span>
                    {alert.subject && (
                      <>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-medium text-slate-600">{alert.subject}</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-medium text-slate-900 leading-snug">{alert.message}</p>
                  {alert.hint && (
                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{alert.hint}</p>
                  )}
                </div>
              </div>

              {alert.subject && (
                <button
                  type="button"
                  onClick={() => onQuickLog({ subject: alert.subject })}
                  className="self-start sm:self-center min-h-[40px] sm:min-h-[36px] px-3.5 py-2 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Log {alert.subject}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
