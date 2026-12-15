import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DashboardView } from './components/DashboardView';
import {
  FocusExamsView,
  TIMER_PRESETS,
  TimerMode,
  TimerStatus,
} from './components/FocusExamsView';
import { HistoryView } from './components/HistoryView';
import { Navbar } from './components/Navbar';
import { SessionModal } from './components/SessionModal';
import { SprintBotWidget } from './components/SprintBotWidget';
import { ToastBanner } from './components/ToastBanner';
import {
  ActiveTab,
  ExamItem,
  SessionFormPrefill,
  StudySession,
  ToastState,
} from './types';
import { computeDashboardMetrics } from './utils/analytics';
import { getLocalDateString } from './utils/dateUtils';
import {
  DEFAULT_WEEKLY_GOAL,
  createDemoData,
  generateId,
  loadPersistedData,
  saveAllData,
  saveExams,
  saveSessions,
  saveWeeklyGoal,
} from './utils/storage';
import { resetDailyChallengeStorage } from './utils/spacedChallenge';
import { ValidatedSessionPayload } from './utils/validation';

function getDurationMsForMode(mode: TimerMode): number {
  const preset = TIMER_PRESETS.find((p) => p.id === mode);
  return preset ? preset.minutes * 60_000 : 0;
}

function formatCompactTimerBadge(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function App() {
  // Hydrate state synchronously from localStorage (seeds dynamic demo data if empty)
  const initialData = useMemo(() => loadPersistedData(), []);

  const [sessions, setSessions] = useState<StudySession[]>(initialData.sessions);
  const [weeklyGoalHours, setWeeklyGoalHours] = useState<number>(initialData.weeklyGoalHours);
  const [exams, setExams] = useState<ExamItem[]>(initialData.exams);
  const [todayStr, setTodayStr] = useState<string>(() => getLocalDateString());

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');

  // Session Add/Edit Modal state
  const [isSessionModalOpen, setIsSessionModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<StudySession | null>(null);
  const [modalPrefill, setModalPrefill] = useState<SessionFormPrefill | null>(null);

  // Clear All Confirmation Dialog state
  const [isClearDialogOpen, setIsClearDialogOpen] = useState(false);

  // Reactive SprintBuddy triggers (new session logged / demo reset)
  const [lastLoggedSession, setLastLoggedSession] = useState<StudySession | null>(null);
  const [challengeResetVersion, setChallengeResetVersion] = useState(0);

  // Toast state with safe timeout cleanup on consecutive actions
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  // Lifted Focus Timer state so switching views never resets an active timer
  const [timerMode, setTimerMode] = useState<TimerMode>('pomodoro25');
  const [timerStatus, setTimerStatus] = useState<TimerStatus>('idle');
  const [timerAccumulatedMs, setTimerAccumulatedMs] = useState<number>(0);
  const [timerStartedAtMs, setTimerStartedAtMs] = useState<number | null>(null);
  const [timerNowMs, setTimerNowMs] = useState<number>(() => Date.now());

  const showToast = useCallback((nextToast: ToastState, durationMs: number = 4000) => {
    if (toastTimeoutRef.current !== null) {
      window.clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = null;
    }
    setToast(nextToast);
    toastTimeoutRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimeoutRef.current = null;
    }, durationMs);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimeoutRef.current !== null) {
      window.clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = null;
    }
    setToast(null);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current !== null) {
        window.clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  // Keep local calendar date fresh if the user leaves the tab open past midnight
  useEffect(() => {
    const interval = window.setInterval(() => {
      const latestToday = getLocalDateString();
      setTodayStr((prev) => (prev === latestToday ? prev : latestToday));
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  // Tick timer while running using timestamp math (immune to tab background throttling)
  const timerDurationMs = getDurationMsForMode(timerMode);
  const timerElapsedMs = useMemo(() => {
    const runningDelta =
      timerStatus === 'running' && timerStartedAtMs !== null
        ? Math.max(0, timerNowMs - timerStartedAtMs)
        : 0;
    const total = timerAccumulatedMs + runningDelta;
    if (timerDurationMs > 0) {
      return Math.min(timerDurationMs, total);
    }
    return total;
  }, [timerStatus, timerStartedAtMs, timerNowMs, timerAccumulatedMs, timerDurationMs]);

  useEffect(() => {
    if (timerStatus !== 'running') return;
    const interval = window.setInterval(() => {
      const now = Date.now();
      setTimerNowMs(now);

      if (timerDurationMs > 0 && timerStartedAtMs !== null) {
        const total = timerAccumulatedMs + Math.max(0, now - timerStartedAtMs);
        if (total >= timerDurationMs) {
          setTimerAccumulatedMs(timerDurationMs);
          setTimerStartedAtMs(null);
          setTimerStatus('completed');
          showToast(
            {
              id: generateId('toast'),
              message: 'Focus block finished! Click "Finish & Log Session" to save it.',
              variant: 'success',
            },
            5000,
          );
        }
      }
    }, 250);

    return () => window.clearInterval(interval);
  }, [timerStatus, timerStartedAtMs, timerAccumulatedMs, timerDurationMs, showToast]);

  // Derived analytics recalculated synchronously on every change
  const metrics = useMemo(
    () => computeDashboardMetrics(sessions, weeklyGoalHours, exams, todayStr),
    [sessions, weeklyGoalHours, exams, todayStr],
  );

  const existingSubjects = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sessions) {
      const key = s.subject.trim().toLowerCase();
      if (key && !map.has(key)) map.set(key, s.subject.trim());
    }
    for (const e of exams) {
      const key = e.subject.trim().toLowerCase();
      if (key && !map.has(key)) map.set(key, e.subject.trim());
    }
    return Array.from(map.values());
  }, [sessions, exams]);

  // Modal handlers
  const handleOpenAddModal = useCallback((prefill?: SessionFormPrefill) => {
    setEditingSession(null);
    setModalPrefill(prefill ?? null);
    setIsSessionModalOpen(true);
  }, []);

  const handleOpenEditModal = useCallback((session: StudySession) => {
    setModalPrefill(null);
    setEditingSession(session);
    setIsSessionModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsSessionModalOpen(false);
    setEditingSession(null);
    setModalPrefill(null);
  }, []);

  const handleSaveSession = useCallback(
    (payload: ValidatedSessionPayload, editingId?: string) => {
      let createdSession: StudySession | null = null;
      if (!editingId) {
        createdSession = {
          id: generateId('session'),
          date: payload.date,
          subject: payload.subject,
          topic: payload.topic,
          minutes: payload.minutes,
          confidence: payload.confidence,
          createdAt: new Date().toISOString(),
        };
      }

      setSessions((prev) => {
        const next = editingId
          ? prev.map((item) =>
              item.id === editingId
                ? {
                    ...item,
                    date: payload.date,
                    subject: payload.subject,
                    topic: payload.topic,
                    minutes: payload.minutes,
                    confidence: payload.confidence,
                  }
                : item,
            )
          : [createdSession!, ...prev];
        saveSessions(next);
        return next;
      });

      if (createdSession) {
        setLastLoggedSession(createdSession);
      }

      handleCloseModal();
      showToast({
        id: generateId('toast'),
        message: editingId
          ? `Updated ${payload.subject} session`
          : `Saved ${payload.minutes} min of ${payload.subject}`,
        variant: 'success',
      });
    },
    [handleCloseModal, showToast],
  );

  // Instant Delete with Clean Undo Toast (restores exact StudySession object by re-insertion)
  const handleDeleteSession = useCallback(
    (sessionToDelete: StudySession) => {
      setSessions((prev) => {
        const next = prev.filter((item) => item.id !== sessionToDelete.id);
        saveSessions(next);
        return next;
      });

      showToast(
        {
          id: generateId('toast'),
          message: `Deleted ${sessionToDelete.subject} session`,
          variant: 'undo',
          onUndo: () => {
            setSessions((prev) => {
              if (prev.some((s) => s.id === sessionToDelete.id)) return prev;
              const restored = [sessionToDelete, ...prev];
              saveSessions(restored);
              return restored;
            });
            showToast({
              id: generateId('toast'),
              message: `Restored ${sessionToDelete.subject} session`,
              variant: 'success',
            });
          },
        },
        6000,
      );
    },
    [showToast],
  );

  // Weekly goal update
  const handleUpdateWeeklyGoal = useCallback(
    (newGoal: number) => {
      setWeeklyGoalHours(newGoal);
      saveWeeklyGoal(newGoal);
      showToast({
        id: generateId('toast'),
        message: `Weekly goal updated to ${newGoal} hrs`,
        variant: 'success',
      });
    },
    [showToast],
  );

  // Reset Demo Data & Clear All Data
  const handleResetDemo = useCallback(() => {
    const demo = createDemoData(todayStr);
    setSessions(demo.sessions);
    setWeeklyGoalHours(demo.weeklyGoalHours);
    setExams(demo.exams);
    saveAllData(demo);
    resetDailyChallengeStorage();
    setChallengeResetVersion((v) => v + 1);
    showToast({
      id: generateId('toast'),
      message: 'Demo data restored',
      variant: 'info',
    });
  }, [todayStr, showToast]);

  const handleConfirmClearAll = useCallback(() => {
    const emptyData = {
      sessions: [] as StudySession[],
      weeklyGoalHours: DEFAULT_WEEKLY_GOAL,
      exams: [] as ExamItem[],
    };
    setSessions(emptyData.sessions);
    setWeeklyGoalHours(emptyData.weeklyGoalHours);
    setExams(emptyData.exams);
    saveAllData(emptyData);
    resetDailyChallengeStorage();
    setChallengeResetVersion((v) => v + 1);
    setIsClearDialogOpen(false);
    showToast({
      id: generateId('toast'),
      message: 'All study sessions and exams cleared',
      variant: 'info',
    });
  }, [showToast]);

  // Exam handlers
  const handleAddExam = useCallback(
    (input: { name: string; subject: string; date: string }) => {
      const newExam: ExamItem = {
        id: generateId('exam'),
        name: input.name,
        subject: input.subject,
        date: input.date,
        createdAt: new Date().toISOString(),
      };
      setExams((prev) => {
        const next = [...prev, newExam];
        saveExams(next);
        return next;
      });
      showToast({
        id: generateId('toast'),
        message: `Added exam countdown: ${input.name}`,
        variant: 'success',
      });
    },
    [showToast],
  );

  const handleDeleteExam = useCallback(
    (id: string) => {
      setExams((prev) => {
        const next = prev.filter((e) => e.id !== id);
        saveExams(next);
        return next;
      });
      showToast({
        id: generateId('toast'),
        message: 'Exam countdown removed',
        variant: 'info',
      });
    },
    [showToast],
  );

  // Focus Timer handlers (lifted in App so timer survives tab changes)
  const handleSelectTimerMode = useCallback((mode: TimerMode) => {
    setTimerMode(mode);
    setTimerStatus('idle');
    setTimerAccumulatedMs(0);
    setTimerStartedAtMs(null);
  }, []);

  const handleStartTimer = useCallback(() => {
    const now = Date.now();
    setTimerNowMs(now);
    setTimerStartedAtMs(now);
    setTimerStatus('running');
  }, []);

  const handlePauseTimer = useCallback(() => {
    if (timerStatus !== 'running' || timerStartedAtMs === null) return;
    const now = Date.now();
    const total = timerAccumulatedMs + Math.max(0, now - timerStartedAtMs);
    setTimerAccumulatedMs(timerDurationMs > 0 ? Math.min(timerDurationMs, total) : total);
    setTimerStartedAtMs(null);
    setTimerStatus('paused');
  }, [timerStatus, timerStartedAtMs, timerAccumulatedMs, timerDurationMs]);

  const handleResetTimer = useCallback(() => {
    setTimerStatus('idle');
    setTimerAccumulatedMs(0);
    setTimerStartedAtMs(null);
  }, []);

  const handleFinishAndLogTimer = useCallback(() => {
    const currentElapsed =
      timerStatus === 'running' && timerStartedAtMs !== null
        ? timerAccumulatedMs + Math.max(0, Date.now() - timerStartedAtMs)
        : timerAccumulatedMs;
    const clampedElapsed =
      timerDurationMs > 0 ? Math.min(timerDurationMs, currentElapsed) : currentElapsed;
    const minutesToLog = Math.max(1, Math.ceil(clampedElapsed / 60_000));

    // Pause & reset timer cleanly before opening pre-filled session form
    setTimerStatus('idle');
    setTimerAccumulatedMs(0);
    setTimerStartedAtMs(null);

    handleOpenAddModal({
      minutes: minutesToLog,
      date: todayStr,
    });
  }, [timerStatus, timerStartedAtMs, timerAccumulatedMs, timerDurationMs, handleOpenAddModal, todayStr]);

  const runningTimerLabel = useMemo(() => {
    if (timerStatus !== 'running') return null;
    const displayed =
      timerMode === 'stopwatch'
        ? timerElapsedMs
        : Math.max(0, timerDurationMs - timerElapsedMs);
    return formatCompactTimerBadge(displayed);
  }, [timerStatus, timerMode, timerElapsedMs, timerDurationMs]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenLogModal={() => handleOpenAddModal()}
        runningTimerLabel={runningTimerLabel}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-24 md:pb-12">
        {activeTab === 'dashboard' && (
          <DashboardView
            metrics={metrics}
            weeklyGoalHours={weeklyGoalHours}
            todayStr={todayStr}
            sessionCount={sessions.length}
            onUpdateWeeklyGoal={handleUpdateWeeklyGoal}
            onOpenLogModal={handleOpenAddModal}
            onResetDemo={handleResetDemo}
            onRequestClearAll={() => setIsClearDialogOpen(true)}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            sessions={sessions}
            todayStr={todayStr}
            onEditSession={handleOpenEditModal}
            onDeleteSession={handleDeleteSession}
            onOpenLogModal={() => handleOpenAddModal()}
          />
        )}

        {activeTab === 'focus' && (
          <FocusExamsView
            timerMode={timerMode}
            timerStatus={timerStatus}
            elapsedMs={timerElapsedMs}
            durationMs={timerDurationMs}
            onSelectTimerMode={handleSelectTimerMode}
            onStartTimer={handleStartTimer}
            onPauseTimer={handlePauseTimer}
            onResetTimer={handleResetTimer}
            onFinishAndLog={handleFinishAndLogTimer}
            exams={exams}
            existingSubjects={existingSubjects}
            todayStr={todayStr}
            onAddExam={handleAddExam}
            onDeleteExam={handleDeleteExam}
          />
        )}
      </main>

      <SessionModal
        isOpen={isSessionModalOpen}
        editingSession={editingSession}
        prefill={modalPrefill}
        existingSubjects={existingSubjects}
        todayStr={todayStr}
        onClose={handleCloseModal}
        onSave={handleSaveSession}
      />

      <ConfirmDialog
        isOpen={isClearDialogOpen}
        title="Clear all study data?"
        description="This will remove all saved study sessions and exam countdowns from this browser and reset your weekly goal to 10 hours. You can always restore sample data with Reset Demo Data."
        confirmLabel="Clear All Data"
        onCancel={() => setIsClearDialogOpen(false)}
        onConfirm={handleConfirmClearAll}
      />

      <SprintBotWidget
        sessions={sessions}
        metrics={metrics}
        weeklyGoalHours={weeklyGoalHours}
        exams={exams}
        existingSubjects={existingSubjects}
        todayStr={todayStr}
        lastLoggedSession={lastLoggedSession}
        challengeResetVersion={challengeResetVersion}
        onOpenLogModal={handleOpenAddModal}
      />

      <ToastBanner toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
