import {
  COMMON_SUBJECTS,
  CoachRecommendation,
  DashboardMetrics,
  ExamItem,
  SmartAlert,
  StudySession,
  SubjectChartDatum,
  WeakestSubjectSummary,
} from '../types';
import {
  diffCalendarDays,
  formatCleanHours,
  getLocalDateString,
  isWithinLast7Days,
  shiftLocalDate,
} from './dateUtils';
import { getSubjectColor } from './subjectColors';

/**
 * Sorts study sessions newest-first:
 * Primary sort: date descending (YYYY-MM-DD)
 * Secondary sort: createdAt descending (ISO timestamp)
 */
export function sortSessionsNewestFirst(sessions: StudySession[]): StudySession[] {
  return [...sessions].sort((a, b) => {
    const dateCmp = b.date.localeCompare(a.date);
    if (dateCmp !== 0) return dateCmp;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

/**
 * Sorts upcoming exams soonest-first by calendar date.
 */
export function sortExamsSoonestFirst(exams: ExamItem[]): ExamItem[] {
  return [...exams].sort((a, b) => {
    const dateCmp = a.date.localeCompare(b.date);
    if (dateCmp !== 0) return dateCmp;
    return a.name.localeCompare(b.name);
  });
}

/**
 * Computes consecutive-day study streak counting backwards from today
 * (or yesterday if the student hasn't logged a session yet today).
 */
export function computeStudyStreak(
  sessions: StudySession[],
  todayStr: string = getLocalDateString(),
): { streak: number; studiedToday: boolean } {
  if (sessions.length === 0) {
    return { streak: 0, studiedToday: false };
  }

  const loggedDates = new Set(sessions.map((s) => s.date));
  const studiedToday = loggedDates.has(todayStr);
  const yesterdayStr = shiftLocalDate(todayStr, -1);

  let cursor = studiedToday ? todayStr : loggedDates.has(yesterdayStr) ? yesterdayStr : null;
  if (!cursor) {
    return { streak: 0, studiedToday: false };
  }

  let streak = 0;
  while (cursor && loggedDates.has(cursor)) {
    streak += 1;
    cursor = shiftLocalDate(cursor, -1);
  }

  return { streak, studiedToday };
}

function buildSubjectChartData(sessions: StudySession[]): SubjectChartDatum[] {
  const totals = new Map<string, { label: string; minutes: number }>();
  for (const session of sessions) {
    const subject = session.subject.trim();
    const key = subject.toLowerCase();
    const existing = totals.get(key);
    if (!existing) {
      totals.set(key, { label: subject, minutes: session.minutes });
    } else {
      existing.minutes += session.minutes;
    }
  }

  return Array.from(totals.values())
    .map(({ label, minutes }) => ({
      subject: label,
      minutes,
      hours: Math.round((minutes / 60) * 100) / 100,
      color: getSubjectColor(label).hex,
    }))
    .sort((a, b) => b.minutes - a.minutes || a.subject.localeCompare(b.subject));
}

interface SubjectStats {
  subject: string;
  totalMinutes: number;
  sessionCount: number;
  confidenceSum: number;
  avgConfidence: number;
  minConfidence: number;
  latestConfidence: number;
  mostRecentDate: string;
  mostRecentTopic: string;
  daysInactive: number;
}

function aggregateBySubject(sessions: StudySession[], todayStr: string): SubjectStats[] {
  const sortedNewest = sortSessionsNewestFirst(sessions);
  const map = new Map<string, SubjectStats>();

  for (const session of sortedNewest) {
    const subject = session.subject.trim();
    const key = subject.toLowerCase();
    const existing = map.get(key);

    if (!existing) {
      map.set(key, {
        subject,
        totalMinutes: session.minutes,
        sessionCount: 1,
        confidenceSum: session.confidence,
        avgConfidence: session.confidence,
        minConfidence: session.confidence,
        latestConfidence: session.confidence,
        mostRecentDate: session.date,
        mostRecentTopic: session.topic,
        daysInactive: diffCalendarDays(session.date, todayStr),
      });
    } else {
      existing.totalMinutes += session.minutes;
      existing.sessionCount += 1;
      existing.confidenceSum += session.confidence;
      existing.avgConfidence = existing.confidenceSum / existing.sessionCount;
      existing.minConfidence = Math.min(existing.minConfidence, session.confidence);
    }
  }

  return Array.from(map.values());
}

function formatScore(score: number): string {
  const rounded = Math.round(score * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/**
 * Generates up to 3 specific, actionable rule-based recommendations
 * from live sessions, goal status, inactivity, confidence, and upcoming exams.
 */
function buildCoachRecommendations(params: {
  subjectStats: SubjectStats[];
  weakestSubject: WeakestSubjectSummary | null;
  remainingHours: number;
  weeklyGoalHours: number;
  last7DaysHours: number;
  exams: ExamItem[];
  todayStr: string;
}): CoachRecommendation[] {
  const {
    subjectStats,
    weakestSubject,
    remainingHours,
    weeklyGoalHours,
    last7DaysHours,
    exams,
    todayStr,
  } = params;

  const recommendations: CoachRecommendation[] = [];

  if (subjectStats.length === 0) {
    recommendations.push({
      id: 'coach-start',
      focusLabel: 'First Step',
      headline: 'Log your first 25-minute study sprint today',
      detail: `Starting with one focused block builds momentum toward your ${formatCleanHours(
        weeklyGoalHours,
      )}-hour weekly target and unlocks subject analytics.`,
      suggestedMinutes: 25,
    });
    return recommendations;
  }

  const upcomingExams = sortExamsSoonestFirst(
    exams.filter((exam) => diffCalendarDays(todayStr, exam.date) >= 0),
  );

  // 1. Weakest subject (enhanced if an upcoming exam matches it)
  if (weakestSubject) {
    const matchingExam = upcomingExams.find(
      (e) => e.subject.trim().toLowerCase() === weakestSubject.subject.toLowerCase(),
    );
    const examDays = matchingExam ? diffCalendarDays(todayStr, matchingExam.date) : null;
    const examPhrase =
      matchingExam && examDays !== null
        ? examDays === 0
          ? ` and your ${matchingExam.name} is today`
          : ` and your ${matchingExam.name} is in ${examDays} ${examDays === 1 ? 'day' : 'days'}`
        : '';

    const suggestedMinutes = weakestSubject.avgConfidence <= 2 ? 30 : 25;
    recommendations.push({
      id: 'coach-weakest',
      focusLabel: 'Priority Revision',
      headline: `Prioritize ${suggestedMinutes} minutes of ${weakestSubject.subject} today`,
      detail: `${weakestSubject.subject} currently has your lowest confidence (${formatScore(
        weakestSubject.avgConfidence,
      )}/5)${examPhrase}. Review core mistakes and solve 3–5 practice problems.`,
      actionSubject: weakestSubject.subject,
      suggestedMinutes,
    });
  }

  // 2. Inactive subject (>= 3 days) not already covered as weakest subject
  const inactiveSubjects = subjectStats
    .filter((s) => s.daysInactive >= 3)
    .sort((a, b) => a.daysInactive - b.daysInactive);

  const primaryInactive =
    inactiveSubjects.find(
      (s) => !weakestSubject || s.subject !== weakestSubject.subject,
    ) ?? inactiveSubjects[0];

  if (primaryInactive) {
    const topicContext = primaryInactive.mostRecentTopic
      ? ` (last covered: ${primaryInactive.mostRecentTopic})`
      : '';
    recommendations.push({
      id: 'coach-inactive',
      focusLabel: 'Refresh Memory',
      headline: `Revisit ${primaryInactive.subject} with a 25-minute refresher`,
      detail: `It has been ${primaryInactive.daysInactive} days since your last ${primaryInactive.subject} session${topicContext}. A short spaced-repetition review prevents forgetting.`,
      actionSubject: primaryInactive.subject,
      suggestedMinutes: 25,
    });
  } else if (upcomingExams.length > 0) {
    const soonest = upcomingExams[0];
    const daysLeft = diffCalendarDays(todayStr, soonest.date);
    recommendations.push({
      id: 'coach-exam',
      focusLabel: 'Exam Prep',
      headline: `Prep for ${soonest.name} (${soonest.subject})`,
      detail:
        daysLeft === 0
          ? `Your ${soonest.subject} exam is today—do a calm 15-minute formula and key-concept recap.`
          : `With ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left until ${soonest.name}, schedule a timed 45-minute practice block.`,
      actionSubject: soonest.subject,
      suggestedMinutes: daysLeft === 0 ? 15 : 45,
    });
  }

  // 3. Weekly target pacing or mastery stretch
  if (remainingHours > 0) {
    const remainingMinutes = Math.ceil(remainingHours * 60);
    const dailyMinutes = Math.max(15, Math.ceil(remainingMinutes / 3));
    recommendations.push({
      id: 'coach-goal',
      focusLabel: 'Weekly Target',
      headline: `Close your ${formatCleanHours(remainingHours)}-hour weekly gap steadily`,
      detail: `Aim for ${dailyMinutes} minutes per day over the next 3 days (or two 45-minute focus sprints) to reach your ${formatCleanHours(
        weeklyGoalHours,
      )}-hour weekly goal.`,
      suggestedMinutes: Math.min(45, dailyMinutes),
    });
  } else {
    recommendations.push({
      id: 'coach-achieved',
      focusLabel: 'Goal Achieved',
      headline: `Target hit (${formatCleanHours(last7DaysHours)} hrs)—lock in retention`,
      detail: `You’ve cleared your ${formatCleanHours(
        weeklyGoalHours,
      )}-hour goal for the last 7 days. Use a light 15-minute recap session to turn confident topics into long-term mastery.`,
      suggestedMinutes: 15,
    });
  }

  return recommendations.slice(0, 3);
}

/**
 * Case-insensitively matches a trimmed subject name against existing logged subjects
 * and common presets so variants like "science" and "Science" merge into one subject.
 */
export function normalizeSubjectName(rawSubject: string, existingSubjects: string[]): string {
  const trimmed = rawSubject.trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();

  const existingMatch = existingSubjects.find((s) => s.trim().toLowerCase() === lower);
  if (existingMatch) return existingMatch.trim();

  const presetMatch = COMMON_SUBJECTS.find((s) => s.toLowerCase() === lower);
  if (presetMatch) return presetMatch;

  return trimmed;
}

/**
 * Pure analytics engine recomputing all KPIs, charts, streak, smart alerts, and Study Coach tips.
 */
export function computeDashboardMetrics(
  sessions: StudySession[],
  weeklyGoalHours: number,
  exams: ExamItem[],
  todayStr: string = getLocalDateString(),
): DashboardMetrics {
  const last7DaysSessions = sessions.filter((s) => isWithinLast7Days(s.date, todayStr));
  const last7DaysMinutes = last7DaysSessions.reduce((acc, s) => acc + s.minutes, 0);
  const allTimeMinutes = sessions.reduce((acc, s) => acc + s.minutes, 0);
  const last7DaysHours = last7DaysMinutes / 60;

  const safeGoal = weeklyGoalHours > 0 ? weeklyGoalHours : 10;
  const goalPercentActual = Math.round((last7DaysHours / safeGoal) * 100);
  const goalPercentCapped = Math.min(100, Math.max(0, (last7DaysHours / safeGoal) * 100));
  const remainingHours = Math.max(0, safeGoal - last7DaysHours);
  const isGoalAchieved = safeGoal - last7DaysHours <= 0.0001;

  const subjectStats = aggregateBySubject(sessions, todayStr);

  // Weakest subject: lowest average confidence, tie-broken by lowest single recorded confidence score
  let weakestSubject: WeakestSubjectSummary | null = null;
  if (subjectStats.length > 0) {
    const sortedWeakest = [...subjectStats].sort((a, b) => {
      if (Math.abs(a.avgConfidence - b.avgConfidence) > 0.0001) {
        return a.avgConfidence - b.avgConfidence;
      }
      if (a.minConfidence !== b.minConfidence) {
        return a.minConfidence - b.minConfidence;
      }
      if (a.totalMinutes !== b.totalMinutes) {
        return a.totalMinutes - b.totalMinutes;
      }
      return a.subject.localeCompare(b.subject);
    });
    const w = sortedWeakest[0];
    weakestSubject = {
      subject: w.subject,
      avgConfidence: Math.round(w.avgConfidence * 10) / 10,
      minConfidence: w.minConfidence,
      sessionCount: w.sessionCount,
      totalMinutes: w.totalMinutes,
    };
  }

  const { streak: studyStreak, studiedToday } = computeStudyStreak(sessions, todayStr);
  const chartDataLast7Days = buildSubjectChartData(last7DaysSessions);
  const chartDataAllTime = buildSubjectChartData(sessions);

  // Build Smart Alerts (F6)
  const smartAlerts: SmartAlert[] = [];

  // 1. Subject Inactivity Alerts (>= 3 calendar days since most recent session)
  const inactiveAlerts = subjectStats
    .filter((s) => s.daysInactive >= 3)
    .sort((a, b) => a.daysInactive - b.daysInactive || a.subject.localeCompare(b.subject));

  for (const stat of inactiveAlerts) {
    smartAlerts.push({
      id: `inactivity-${stat.subject}`,
      type: 'inactivity',
      categoryLabel: 'Inactivity Alert',
      message: `You haven’t studied ${stat.subject} for ${stat.daysInactive} days. Time to revise it!`,
      hint: stat.mostRecentTopic
        ? `Last topic: ${stat.mostRecentTopic}`
        : `Last studied on ${stat.mostRecentDate}`,
      subject: stat.subject,
    });
  }

  // 2. Weekly Goal Progress Alert
  if (!isGoalAchieved) {
    const formattedRem = formatCleanHours(remainingHours);
    const suggestedPerDay = formatCleanHours(Math.max(0.25, remainingHours / 3));
    smartAlerts.push({
      id: 'weekly-goal-shortfall',
      type: 'goal_shortfall',
      categoryLabel: 'Weekly Target',
      message: `You’re ${formattedRem} hours short of this week’s target.`,
      hint: `Pace suggestion: ~${suggestedPerDay} hrs/day over the next 3 days to reach ${formatCleanHours(
        safeGoal,
      )} hrs.`,
    });
  } else {
    smartAlerts.push({
      id: 'weekly-goal-achieved',
      type: 'goal_achieved',
      categoryLabel: 'Goal Met',
      message: `Weekly target achieved! You’ve logged ${formatCleanHours(
        last7DaysHours,
      )} hours in the last 7 days.`,
      hint: `Target was ${formatCleanHours(safeGoal)} hrs/week. Great consistency!`,
    });
  }

  // 3. Low-Confidence Nudges (strictly average confidence <= 2)
  const lowConfidenceSubjects = subjectStats
    .filter((s) => s.avgConfidence <= 2)
    .sort((a, b) => a.avgConfidence - b.avgConfidence || a.subject.localeCompare(b.subject));

  for (const stat of lowConfidenceSubjects) {
    const avgFormatted = (Math.round(stat.avgConfidence * 10) / 10).toFixed(1);
    smartAlerts.push({
      id: `low-conf-${stat.subject}`,
      type: 'low_confidence',
      categoryLabel: 'Low Confidence',
      message: `Your confidence in ${stat.subject} is low (avg ${avgFormatted}/5). Schedule a short focused revision session.`,
      subject: stat.subject,
    });
  }

  const coachRecommendations = buildCoachRecommendations({
    subjectStats,
    weakestSubject,
    remainingHours: isGoalAchieved ? 0 : remainingHours,
    weeklyGoalHours: safeGoal,
    last7DaysHours,
    exams,
    todayStr,
  });

  return {
    last7DaysMinutes,
    last7DaysHours,
    allTimeMinutes,
    goalPercentActual,
    goalPercentCapped,
    remainingHours: isGoalAchieved ? 0 : remainingHours,
    isGoalAchieved,
    weakestSubject,
    studyStreak,
    studiedToday,
    chartDataLast7Days,
    chartDataAllTime,
    smartAlerts,
    coachRecommendations,
  };
}
