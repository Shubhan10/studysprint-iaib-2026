import {
  Check,
  CheckCircle2,
  Flame,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import { DashboardMetrics, SessionFormPrefill } from '../types';
import {
  formatCleanHours,
  formatDisplayDate,
  formatHoursMinutes,
  formatKpiHours,
  shiftLocalDate,
} from '../utils/dateUtils';
import { getSubjectColor } from '../utils/subjectColors';
import { validateWeeklyGoal } from '../utils/validation';
import { SmartAlertsPanel } from './SmartAlertsPanel';
import { StudyCoachPanel } from './StudyCoachPanel';
import { StudyTimeChart } from './StudyTimeChart';

interface DashboardViewProps {
  metrics: DashboardMetrics;
  weeklyGoalHours: number;
  todayStr: string;
  sessionCount: number;
  onUpdateWeeklyGoal: (newGoal: number) => void;
  onOpenLogModal: (prefill?: SessionFormPrefill) => void;
  onResetDemo: () => void;
  onRequestClearAll: () => void;
}

export function DashboardView({
  metrics,
  weeklyGoalHours,
  todayStr,
  sessionCount,
  onUpdateWeeklyGoal,
  onOpenLogModal,
  onResetDemo,
  onRequestClearAll,
}: DashboardViewProps) {
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(weeklyGoalHours));
  const [goalError, setGoalError] = useState<string | null>(null);

  const windowStartStr = shiftLocalDate(todayStr, -6);

  function startEditingGoal() {
    setGoalDraft(String(weeklyGoalHours));
    setGoalError(null);
    setEditingGoal(true);
  }

  function cancelEditingGoal() {
    setEditingGoal(false);
    setGoalError(null);
  }

  function handleSaveGoal(e: FormEvent) {
    e.preventDefault();
    const result = validateWeeklyGoal(goalDraft);
    if (!result.valid || result.value === undefined) {
      setGoalError(result.error ?? 'Invalid goal');
      return;
    }
    onUpdateWeeklyGoal(result.value);
    setEditingGoal(false);
    setGoalError(null);
  }

  const weakestColor = metrics.weakestSubject
    ? getSubjectColor(metrics.weakestSubject.subject)
    : null;

  return (
    <div className="space-y-6">
      {/* Workspace context bar with Reset Demo / Clear All Data controls */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Study Overview
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            This week ({formatDisplayDate(windowStartStr, todayStr)} –{' '}
            {formatDisplayDate(todayStr, todayStr)}) ·{' '}
            <span className="font-mono tabular-nums">{sessionCount}</span> total{' '}
            {sessionCount === 1 ? 'session' : 'sessions'} logged
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={onResetDemo}
            className="min-h-[40px] sm:min-h-[36px] px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Data
          </button>
          <button
            type="button"
            onClick={onRequestClearAll}
            className="min-h-[40px] sm:min-h-[36px] px-3 py-1.5 text-xs font-medium text-rose-700 hover:text-rose-800 bg-white border border-slate-200 hover:bg-rose-50 rounded-xl transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear All
          </button>
        </div>
      </div>

      {/* F6: Dynamic Smart Alerts Panel */}
      <div data-buddy-anchor="smart-alerts">
        <SmartAlertsPanel alerts={metrics.smartAlerts} onQuickLog={onOpenLogModal} />
      </div>

      {/* F5: 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Total Hours Studied (Last 7 Days) */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Studied (Last 7 Days)</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono tabular-nums text-slate-900">
                {formatKpiHours(metrics.last7DaysHours)}
              </span>
              <span className="text-sm font-medium text-slate-500">hrs</span>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500 font-mono tabular-nums">
            Exact: {formatHoursMinutes(metrics.last7DaysMinutes)} · All-time{' '}
            {formatHoursMinutes(metrics.allTimeMinutes)}
          </p>
        </div>

        {/* KPI 2: Editable Weekly Goal & Progress Bar */}
        <div
          className={`border rounded-2xl p-5 flex flex-col justify-between transition-colors ${
            metrics.isGoalAchieved
              ? 'bg-emerald-50/40 border-emerald-200'
              : 'bg-white border-slate-200'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500">Weekly Goal Progress</p>
              {!editingGoal && (
                <button
                  type="button"
                  onClick={startEditingGoal}
                  className="min-h-[32px] px-2 -mr-2 text-xs font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1 cursor-pointer"
                  aria-label="Edit weekly goal"
                >
                  <Pencil className="h-3 w-3" />
                  Edit
                </button>
              )}
            </div>

            {editingGoal ? (
              <form onSubmit={handleSaveGoal} noValidate className="mt-2 space-y-2">
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={goalDraft}
                    onChange={(e) => {
                      setGoalDraft(e.target.value);
                      if (goalError) setGoalError(null);
                    }}
                    aria-label="Weekly goal hours"
                    className="w-24 min-h-[38px] px-2.5 py-1 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    autoFocus
                  />
                  <span className="text-xs text-slate-500">hrs/wk</span>
                  <button
                    type="submit"
                    aria-label="Save weekly goal"
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={cancelEditingGoal}
                    aria-label="Cancel editing weekly goal"
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {goalError && <p className="text-xs text-rose-600">{goalError}</p>}
              </form>
            ) : (
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {formatKpiHours(metrics.last7DaysHours)}{' '}
                  <span className="text-sm font-normal text-slate-400">/</span>{' '}
                  {formatCleanHours(weeklyGoalHours)}{' '}
                  <span className="text-xs font-sans font-medium text-slate-500">hrs</span>
                </p>
                <span
                  className={`text-sm font-bold font-mono tabular-nums ${
                    metrics.isGoalAchieved ? 'text-emerald-700' : 'text-indigo-700'
                  }`}
                >
                  {metrics.goalPercentActual}%
                </span>
              </div>
            )}
          </div>

          <div className="mt-3">
            <div
              className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden"
              role="progressbar"
              aria-valuenow={metrics.goalPercentActual}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Weekly study goal progress"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  metrics.isGoalAchieved ? 'bg-emerald-500' : 'bg-indigo-600'
                }`}
                style={{ width: `${metrics.goalPercentCapped}%` }}
              />
            </div>
            <p
              className={`mt-2 text-xs flex items-center gap-1 ${
                metrics.isGoalAchieved ? 'text-emerald-700 font-medium' : 'text-slate-500'
              }`}
            >
              {metrics.isGoalAchieved ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  Target achieved this week
                </>
              ) : (
                <span className="font-mono tabular-nums">
                  {formatCleanHours(metrics.remainingHours)} hrs remaining
                </span>
              )}
            </p>
          </div>
        </div>

        {/* KPI 3: Weakest Subject */}
        <div
          data-buddy-anchor="weakest-subject"
          className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between"
        >
          <div>
            <p className="text-xs font-medium text-slate-500">Weakest Subject</p>
            {metrics.weakestSubject ? (
              <>
                <div className="mt-2 flex items-center gap-2 min-w-0">
                  <span
                    className={`h-2.5 w-2.5 rounded-full shrink-0 ${weakestColor?.swatchClass ?? 'bg-slate-400'}`}
                    aria-hidden="true"
                  />
                  <p className="text-lg font-bold text-slate-900 truncate">
                    {metrics.weakestSubject.subject}
                  </p>
                </div>
                <p className="mt-1 text-xs text-slate-600 font-mono tabular-nums">
                  Avg {metrics.weakestSubject.avgConfidence.toFixed(1)} / 5 · Lowest{' '}
                  {metrics.weakestSubject.minConfidence}/5
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-400">No subjects logged yet</p>
            )}
          </div>

          <div className="mt-3">
            {metrics.weakestSubject ? (
              <button
                type="button"
                onClick={() =>
                  onOpenLogModal({ subject: metrics.weakestSubject?.subject })
                }
                className="min-h-[36px] w-full px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Log Revision
              </button>
            ) : (
              <p className="text-xs text-slate-400">Log sessions to spot weak areas</p>
            )}
          </div>
        </div>

        {/* KPI 4: Study Streak */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Study Streak</p>
            <div className="mt-2 flex items-center gap-2">
              <Flame
                className={`h-6 w-6 shrink-0 ${
                  metrics.studyStreak > 0 ? 'text-amber-500' : 'text-slate-300'
                }`}
                aria-hidden="true"
              />
              <span className="text-3xl font-bold font-mono tabular-nums text-slate-900">
                {metrics.studyStreak}
              </span>
              <span className="text-sm font-medium text-slate-500">
                {metrics.studyStreak === 1 ? 'day' : 'days'}
              </span>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            {metrics.studyStreak === 0
              ? 'Log a session today to start a streak'
              : metrics.studiedToday
                ? 'Active today · Keep the momentum going'
                : 'Log a session today to extend your streak'}
          </p>
        </div>
      </div>

      {/* F5: Interactive Recharts Subject Time Bar Chart */}
      <StudyTimeChart
        last7DaysData={metrics.chartDataLast7Days}
        allTimeData={metrics.chartDataAllTime}
        onLogFirst={() => onOpenLogModal()}
      />

      {/* Smart Study Coach directly on Dashboard below the chart */}
      <StudyCoachPanel
        recommendations={metrics.coachRecommendations}
        onStartAction={onOpenLogModal}
      />
    </div>
  );
}
