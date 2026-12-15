export type ConfidenceLevel = 1 | 2 | 3 | 4 | 5;

export interface StudySession {
  id: string;
  date: string; // YYYY-MM-DD in local time
  subject: string;
  topic: string;
  minutes: number; // positive integer 1..1440
  confidence: ConfidenceLevel;
  createdAt: string; // ISO timestamp for newest-first tie-breaking
}

export interface ExamItem {
  id: string;
  name: string;
  subject: string;
  date: string; // YYYY-MM-DD in local time (today or future)
  createdAt: string;
}

export type ActiveTab = 'dashboard' | 'history' | 'focus';
export type QuickDateRange = 'all' | '7d' | '30d';
export type ChartRange = '7d' | 'all';

export interface ConfidenceMeta {
  level: ConfidenceLevel;
  label: string;
  shortLabel: string;
  textColor: string;
  barColor: string;
}

export const CONFIDENCE_LEVELS: ConfidenceMeta[] = [
  {
    level: 1,
    label: 'Struggling',
    shortLabel: '1 · Struggling',
    textColor: 'text-rose-700',
    barColor: 'bg-rose-500',
  },
  {
    level: 2,
    label: 'Needs Work',
    shortLabel: '2 · Needs Work',
    textColor: 'text-amber-700',
    barColor: 'bg-amber-500',
  },
  {
    level: 3,
    label: 'Okay',
    shortLabel: '3 · Okay',
    textColor: 'text-slate-700',
    barColor: 'bg-slate-400',
  },
  {
    level: 4,
    label: 'Good',
    shortLabel: '4 · Good',
    textColor: 'text-indigo-700',
    barColor: 'bg-indigo-500',
  },
  {
    level: 5,
    label: 'Mastered',
    shortLabel: '5 · Mastered',
    textColor: 'text-emerald-700',
    barColor: 'bg-emerald-500',
  },
];

export const COMMON_SUBJECTS: string[] = [
  'Maths',
  'Science',
  'English',
  'History',
  'Computer Science',
  'Physics',
  'Biology',
  'Chemistry',
  'Economics',
];

export interface SmartAlert {
  id: string;
  type: 'inactivity' | 'goal_shortfall' | 'goal_achieved' | 'low_confidence';
  categoryLabel: string;
  message: string;
  hint?: string;
  subject?: string;
}

export interface WeakestSubjectSummary {
  subject: string;
  avgConfidence: number;
  minConfidence: number;
  sessionCount: number;
  totalMinutes: number;
}

export interface SubjectChartDatum {
  subject: string;
  minutes: number;
  hours: number;
  color: string;
}

export interface CoachRecommendation {
  id: string;
  focusLabel: string;
  headline: string;
  detail: string;
  actionSubject?: string;
  suggestedMinutes?: number;
}

export interface DashboardMetrics {
  last7DaysMinutes: number;
  last7DaysHours: number;
  allTimeMinutes: number;
  goalPercentActual: number;
  goalPercentCapped: number;
  remainingHours: number;
  isGoalAchieved: boolean;
  weakestSubject: WeakestSubjectSummary | null;
  studyStreak: number;
  studiedToday: boolean;
  chartDataLast7Days: SubjectChartDatum[];
  chartDataAllTime: SubjectChartDatum[];
  smartAlerts: SmartAlert[];
  coachRecommendations: CoachRecommendation[];
}

export interface SessionFormPrefill {
  subject?: string;
  minutes?: number;
  date?: string;
  topic?: string;
  confidence?: ConfidenceLevel;
}

export interface ToastState {
  id: string;
  message: string;
  variant: 'success' | 'info' | 'undo';
  onUndo?: () => void;
}
