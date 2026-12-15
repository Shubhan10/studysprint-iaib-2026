import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { COMMON_SUBJECTS, ExamItem } from '../types';
import { normalizeSubjectName, sortExamsSoonestFirst } from '../utils/analytics';
import { diffCalendarDays, formatDisplayDate } from '../utils/dateUtils';
import { getSubjectColor } from '../utils/subjectColors';
import { ExamValidationErrors, validateExamInput } from '../utils/validation';

export type TimerMode = 'pomodoro25' | 'deep45' | 'sprint15' | 'stopwatch';
export type TimerStatus = 'idle' | 'running' | 'paused' | 'completed';

export const TIMER_PRESETS: Array<{ id: TimerMode; label: string; minutes: number }> = [
  { id: 'pomodoro25', label: '25m Pomodoro', minutes: 25 },
  { id: 'deep45', label: '45m Deep Work', minutes: 45 },
  { id: 'sprint15', label: '15m Sprint', minutes: 15 },
  { id: 'stopwatch', label: 'Stopwatch', minutes: 0 },
];

interface FocusExamsViewProps {
  timerMode: TimerMode;
  timerStatus: TimerStatus;
  elapsedMs: number;
  durationMs: number;
  onSelectTimerMode: (mode: TimerMode) => void;
  onStartTimer: () => void;
  onPauseTimer: () => void;
  onResetTimer: () => void;
  onFinishAndLog: () => void;
  exams: ExamItem[];
  existingSubjects: string[];
  todayStr: string;
  onAddExam: (exam: { name: string; subject: string; date: string }) => void;
  onDeleteExam: (id: string) => void;
}

function formatTimerClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function FocusExamsView({
  timerMode,
  timerStatus,
  elapsedMs,
  durationMs,
  onSelectTimerMode,
  onStartTimer,
  onPauseTimer,
  onResetTimer,
  onFinishAndLog,
  exams,
  existingSubjects,
  todayStr,
  onAddExam,
  onDeleteExam,
}: FocusExamsViewProps) {
  const [examName, setExamName] = useState('');
  const [examSubject, setExamSubject] = useState('');
  const [customExamSubject, setCustomExamSubject] = useState('');
  const [examDate, setExamDate] = useState('');
  const [examErrors, setExamErrors] = useState<ExamValidationErrors>({});

  const subjectOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of COMMON_SUBJECTS) map.set(s.toLowerCase(), s);
    for (const s of existingSubjects) {
      const t = s.trim();
      if (t && !map.has(t.toLowerCase())) map.set(t.toLowerCase(), t);
    }
    return Array.from(map.values());
  }, [existingSubjects]);

  const sortedExams = useMemo(() => {
    const upcoming = sortExamsSoonestFirst(
      exams.filter((e) => diffCalendarDays(todayStr, e.date) >= 0),
    );
    const past = sortExamsSoonestFirst(
      exams.filter((e) => diffCalendarDays(todayStr, e.date) < 0),
    ).reverse();
    return [...upcoming, ...past];
  }, [exams, todayStr]);

  const isStopwatch = timerMode === 'stopwatch';
  const displayedMs = isStopwatch ? elapsedMs : Math.max(0, durationMs - elapsedMs);
  const progressRatio = isStopwatch
    ? 0
    : durationMs > 0
      ? Math.min(1, elapsedMs / durationMs)
      : 0;
  const loggableMinutes = Math.max(1, Math.ceil(elapsedMs / 60_000));

  function handleExamSubmit(e: FormEvent) {
    e.preventDefault();
    const rawSubject = examSubject === '__custom__' ? customExamSubject : examSubject;
    const validation = validateExamInput(
      { name: examName, subject: rawSubject, date: examDate },
      todayStr,
    );

    if (!validation.valid) {
      setExamErrors(validation.errors);
      return;
    }

    const canonicalSubject = normalizeSubjectName(rawSubject, existingSubjects);
    onAddExam({
      name: examName.trim(),
      subject: canonicalSubject,
      date: examDate.trim(),
    });
    setExamName('');
    setExamSubject('');
    setCustomExamSubject('');
    setExamDate('');
    setExamErrors({});
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
          Focus Timer & Exam Countdowns
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Run distraction-free study blocks that stay active across tabs, and track upcoming test
          dates
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Built-in Focus Timer */}
        <section
          aria-label="Focus Timer"
          className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Focus Timer</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {timerStatus === 'running'
                  ? 'Timer keeps running even if you switch tabs'
                  : timerStatus === 'completed'
                    ? 'Focus block complete! Ready to log your session.'
                    : 'Choose a preset or use the count-up stopwatch'}
              </p>
            </div>
          </div>

          {/* Preset Selector */}
          <div
            role="group"
            aria-label="Timer presets"
            className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-xl"
          >
            {TIMER_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectTimerMode(preset.id)}
                className={`min-h-[40px] px-2 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  timerMode === preset.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Clock Display */}
          <div className="py-6 text-center space-y-4">
            <div
              className={`text-5xl sm:text-6xl font-bold font-mono tabular-nums tracking-tight ${
                timerStatus === 'completed' ? 'text-emerald-600' : 'text-slate-900'
              }`}
              aria-live="off"
            >
              {formatTimerClock(displayedMs)}
            </div>

            {!isStopwatch && (
              <div className="max-w-xs mx-auto">
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      timerStatus === 'completed' ? 'bg-emerald-500' : 'bg-indigo-600'
                    }`}
                    style={{ width: `${Math.round(progressRatio * 100)}%` }}
                  />
                </div>
              </div>
            )}

            <p className="text-xs font-mono tabular-nums text-slate-500">
              Elapsed: {formatTimerClock(elapsedMs)}
              {elapsedMs > 0 && ` · Logs as ${loggableMinutes} min`}
            </p>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {timerStatus === 'running' ? (
              <button
                type="button"
                onClick={onPauseTimer}
                className="min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <Pause className="h-4 w-4" />
                Pause
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartTimer}
                disabled={timerStatus === 'completed'}
                className="min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <Play className="h-4 w-4" />
                {timerStatus === 'paused' ? 'Resume' : 'Start'}
              </button>
            )}

            <button
              type="button"
              onClick={onResetTimer}
              className="min-h-[44px] px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          </div>

          {/* Finish & Log Session CTA */}
          <div className="pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onFinishAndLog}
              className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              Finish & Log Session
              {elapsedMs > 0 ? ` (${loggableMinutes} min)` : ''}
            </button>
          </div>
        </section>

        {/* Exam Countdown Tracker */}
        <section
          aria-label="Exam Countdown Tracker"
          className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl overflow-hidden"
        >
          <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Exam Countdowns</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Sorted soonest first · Feeds into your Smart Study Coach
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {exams.length} {exams.length === 1 ? 'exam' : 'exams'}
            </span>
          </div>

          {/* Add Exam Form */}
          <form
            onSubmit={handleExamSubmit}
            noValidate
            className="p-5 sm:p-6 border-b border-slate-100 space-y-3 bg-slate-50/50"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="exam-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Exam Name
                </label>
                <input
                  id="exam-name"
                  type="text"
                  value={examName}
                  onChange={(e) => {
                    setExamName(e.target.value);
                    if (examErrors.name) setExamErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  placeholder="e.g., Calculus Midterm"
                  className={`w-full min-h-[44px] px-3 py-2 text-sm bg-white border rounded-xl focus:outline-none focus:ring-2 ${
                    examErrors.name
                      ? 'border-rose-400 focus:ring-rose-500'
                      : 'border-slate-200 focus:ring-indigo-500'
                  }`}
                />
                {examErrors.name && (
                  <p role="alert" className="mt-1 text-xs text-rose-600 flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {examErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="exam-subject" className="block text-xs font-semibold text-slate-700 mb-1">
                  Subject
                </label>
                <select
                  id="exam-subject"
                  value={examSubject}
                  onChange={(e) => {
                    setExamSubject(e.target.value);
                    if (examErrors.subject) {
                      setExamErrors((prev) => ({ ...prev, subject: undefined }));
                    }
                  }}
                  className={`w-full min-h-[44px] px-3 py-2 text-sm bg-white border rounded-xl focus:outline-none focus:ring-2 ${
                    examErrors.subject
                      ? 'border-rose-400 focus:ring-rose-500'
                      : 'border-slate-200 focus:ring-indigo-500'
                  }`}
                >
                  <option value="">Select subject...</option>
                  {subjectOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                  <option value="__custom__">Custom subject...</option>
                </select>
                {examSubject === '__custom__' && (
                  <input
                    type="text"
                    value={customExamSubject}
                    onChange={(e) => {
                      setCustomExamSubject(e.target.value);
                      if (examErrors.subject) {
                        setExamErrors((prev) => ({ ...prev, subject: undefined }));
                      }
                    }}
                    placeholder="Subject name"
                    aria-label="Custom exam subject"
                    className="mt-2 w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                )}
                {examErrors.subject && (
                  <p role="alert" className="mt-1 text-xs text-rose-600 flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {examErrors.subject}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="exam-date" className="block text-xs font-semibold text-slate-700 mb-1">
                  Exam Date
                </label>
                <input
                  id="exam-date"
                  type="date"
                  value={examDate}
                  min={todayStr}
                  onChange={(e) => {
                    setExamDate(e.target.value);
                    if (examErrors.date) setExamErrors((prev) => ({ ...prev, date: undefined }));
                  }}
                  className={`w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-white border rounded-xl focus:outline-none focus:ring-2 ${
                    examErrors.date
                      ? 'border-rose-400 focus:ring-rose-500'
                      : 'border-slate-200 focus:ring-indigo-500'
                  }`}
                />
                {examErrors.date && (
                  <p role="alert" className="mt-1 text-xs text-rose-600 flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {examErrors.date}
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Exam Countdown
            </button>
          </form>

          {/* Exam List */}
          {sortedExams.length === 0 ? (
            <div className="p-8 text-center">
              <div className="mx-auto h-10 w-10 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mb-2.5">
                <CalendarClock className="h-5 w-5" />
              </div>
              <p className="text-sm font-semibold text-slate-900">No upcoming exams tracked</p>
              <p className="text-xs text-slate-500 mt-1">
                Add an exam above to see countdowns and get tailored revision prompts.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {sortedExams.map((exam) => {
                const daysLeft = diffCalendarDays(todayStr, exam.date);
                const color = getSubjectColor(exam.subject);

                const countdownText =
                  daysLeft < 0
                    ? 'Completed'
                    : daysLeft === 0
                      ? 'Today'
                      : daysLeft === 1
                        ? '1 day left'
                        : `${daysLeft} days left`;

                const countdownClass =
                  daysLeft < 0
                    ? 'text-slate-400'
                    : daysLeft <= 3
                      ? 'text-rose-700 font-semibold'
                      : daysLeft <= 7
                        ? 'text-amber-700 font-semibold'
                        : 'text-indigo-700 font-semibold';

                return (
                  <li
                    key={exam.id}
                    className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{exam.name}</p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className={`h-2 w-2 rounded-full ${color.swatchClass}`}
                            aria-hidden="true"
                          />
                          <span className={`font-medium ${color.textClass}`}>{exam.subject}</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatDisplayDate(exam.date, todayStr)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-xs font-mono tabular-nums whitespace-nowrap ${countdownClass}`}>
                        {countdownText}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteExam(exam.id)}
                        aria-label={`Delete ${exam.name}`}
                        className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
