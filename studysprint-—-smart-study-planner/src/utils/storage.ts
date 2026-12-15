import { ExamItem, StudySession } from '../types';
import { getLocalDateString, isValidCalendarDate, shiftLocalDate } from './dateUtils';

const STORAGE_KEYS = {
  sessions: 'studysprint_sessions_v1',
  weeklyGoal: 'studysprint_weekly_goal_v1',
  exams: 'studysprint_exams_v1',
  initialized: 'studysprint_initialized_v1',
} as const;

export const DEFAULT_WEEKLY_GOAL = 10;

export interface PersistedAppData {
  sessions: StudySession[];
  weeklyGoalHours: number;
  exams: ExamItem[];
}

/**
 * Generates realistic, purely fictional demo data computed dynamically
 * relative to today's local date so the 7-day window and smart alerts
 * work accurately on any calendar day the app is opened.
 */
export function createDemoData(todayStr: string = getLocalDateString()): PersistedAppData {
  const now = Date.now();
  const sessions: StudySession[] = [
    {
      id: 'demo-maths-today',
      date: todayStr,
      subject: 'Maths',
      topic: 'Algebra — Quadratic Equations',
      minutes: 60,
      confidence: 3,
      createdAt: new Date(now - 1000 * 60 * 30).toISOString(),
    },
    {
      id: 'demo-english-1d',
      date: shiftLocalDate(todayStr, -1),
      subject: 'English',
      topic: 'Essay Structure & Grammar',
      minutes: 45,
      confidence: 4,
      createdAt: new Date(now - 1000 * 60 * 60 * 24).toISOString(),
    },
    {
      id: 'demo-history-2d',
      date: shiftLocalDate(todayStr, -2),
      subject: 'History',
      topic: 'Modern World Timelines',
      minutes: 45,
      confidence: 2,
      createdAt: new Date(now - 1000 * 60 * 60 * 48).toISOString(),
    },
    {
      id: 'demo-science-3d',
      date: shiftLocalDate(todayStr, -3),
      subject: 'Science',
      topic: 'Chemical Reactions',
      minutes: 30,
      confidence: 3,
      createdAt: new Date(now - 1000 * 60 * 60 * 72).toISOString(),
    },
    {
      id: 'demo-cs-8d',
      date: shiftLocalDate(todayStr, -8),
      subject: 'Computer Science',
      topic: 'Recursion Basics',
      minutes: 50,
      confidence: 5,
      createdAt: new Date(now - 1000 * 60 * 60 * 192).toISOString(),
    },
  ];

  const exams: ExamItem[] = [
    {
      id: 'demo-exam-history',
      name: 'Modern World Midterm',
      subject: 'History',
      date: shiftLocalDate(todayStr, 6),
      createdAt: new Date(now - 1000 * 60 * 60 * 10).toISOString(),
    },
    {
      id: 'demo-exam-maths',
      name: 'Algebra & Functions Quiz',
      subject: 'Maths',
      date: shiftLocalDate(todayStr, 12),
      createdAt: new Date(now - 1000 * 60 * 60 * 8).toISOString(),
    },
  ];

  return {
    sessions,
    weeklyGoalHours: DEFAULT_WEEKLY_GOAL,
    exams,
  };
}

function isValidStoredSession(item: unknown): item is StudySession {
  if (!item || typeof item !== 'object') return false;
  const s = item as Partial<StudySession>;
  return (
    typeof s.id === 'string' &&
    typeof s.date === 'string' &&
    isValidCalendarDate(s.date) &&
    typeof s.subject === 'string' &&
    s.subject.trim().length > 0 &&
    typeof s.minutes === 'number' &&
    Number.isInteger(s.minutes) &&
    s.minutes >= 1 &&
    s.minutes <= 1440 &&
    typeof s.confidence === 'number' &&
    s.confidence >= 1 &&
    s.confidence <= 5
  );
}

function isValidStoredExam(item: unknown): item is ExamItem {
  if (!item || typeof item !== 'object') return false;
  const e = item as Partial<ExamItem>;
  return (
    typeof e.id === 'string' &&
    typeof e.name === 'string' &&
    e.name.trim().length > 0 &&
    typeof e.subject === 'string' &&
    e.subject.trim().length > 0 &&
    typeof e.date === 'string' &&
    isValidCalendarDate(e.date)
  );
}

function safeJsonParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Loads app state from localStorage. Automatically seeds dynamic demo data
 * on first visit (including Incognito windows). Respects explicit Clear All Data.
 */
export function loadPersistedData(): PersistedAppData {
  try {
    const initialized = window.localStorage.getItem(STORAGE_KEYS.initialized);
    if (!initialized) {
      const demo = createDemoData();
      saveAllData(demo);
      return demo;
    }

    const parsedSessions = safeJsonParse<unknown>(
      window.localStorage.getItem(STORAGE_KEYS.sessions),
      [],
    );
    const sessions: StudySession[] = Array.isArray(parsedSessions)
      ? parsedSessions
          .filter(isValidStoredSession)
          .map((s) => ({
            ...s,
            topic: typeof s.topic === 'string' ? s.topic : '',
            createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
          }))
      : [];

    const rawGoal = window.localStorage.getItem(STORAGE_KEYS.weeklyGoal);
    const parsedGoal = rawGoal ? Number(rawGoal) : DEFAULT_WEEKLY_GOAL;
    const weeklyGoalHours =
      Number.isFinite(parsedGoal) && parsedGoal >= 0.5 && parsedGoal <= 168
        ? parsedGoal
        : DEFAULT_WEEKLY_GOAL;

    const parsedExams = safeJsonParse<unknown>(
      window.localStorage.getItem(STORAGE_KEYS.exams),
      [],
    );
    const exams: ExamItem[] = Array.isArray(parsedExams)
      ? parsedExams
          .filter(isValidStoredExam)
          .map((e) => ({
            ...e,
            createdAt: typeof e.createdAt === 'string' ? e.createdAt : new Date().toISOString(),
          }))
      : [];

    return { sessions, weeklyGoalHours, exams };
  } catch {
    return createDemoData();
  }
}

export function saveSessions(sessions: StudySession[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.sessions, JSON.stringify(sessions));
    window.localStorage.setItem(STORAGE_KEYS.initialized, 'true');
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function saveWeeklyGoal(weeklyGoalHours: number): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.weeklyGoal, String(weeklyGoalHours));
    window.localStorage.setItem(STORAGE_KEYS.initialized, 'true');
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function saveExams(exams: ExamItem[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.exams, JSON.stringify(exams));
    window.localStorage.setItem(STORAGE_KEYS.initialized, 'true');
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function saveAllData(data: PersistedAppData): void {
  saveSessions(data.sessions);
  saveWeeklyGoal(data.weeklyGoalHours);
  saveExams(data.exams);
}

export function generateId(prefix: string = 'item'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
