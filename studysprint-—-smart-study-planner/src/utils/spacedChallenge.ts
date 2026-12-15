import { pickQuizQuestions, QuizQuestion } from '../data/quizBank';
import { StudySession } from '../types';
import { sortSessionsNewestFirst } from './analytics';
import { diffCalendarDays, getLocalDateString, isValidCalendarDate, shiftLocalDate } from './dateUtils';

const DAILY_CHALLENGE_KEY = 'studysprint_daily_challenge_v1';

export interface DailyChallengeState {
  lastCompletedDate: string | null; // local YYYY-MM-DD
  challengeStreak: number;
  todayScore: number | null;
  todayTotal: number | null;
  missedSubjectsToday: string[];
}

export interface FeaturedChallengeSubject {
  subject: string;
  daysAgo: number;
  avgConfidence: number;
  latestTopic: string;
}

export interface DailyMemoryChallengePlan {
  questions: QuizQuestion[];
  featuredSubjects: FeaturedChallengeSubject[];
  introPitch: string;
}

const DEFAULT_CHALLENGE_STATE: DailyChallengeState = {
  lastCompletedDate: null,
  challengeStreak: 0,
  todayScore: null,
  todayTotal: null,
  missedSubjectsToday: [],
};

/**
 * Loads daily memory challenge state from localStorage safely.
 */
export function loadDailyChallengeState(
  todayStr: string = getLocalDateString(),
): DailyChallengeState {
  try {
    const raw = window.localStorage.getItem(DAILY_CHALLENGE_KEY);
    if (!raw) return { ...DEFAULT_CHALLENGE_STATE };
    const parsed = JSON.parse(raw) as Partial<DailyChallengeState>;
    const lastDate =
      typeof parsed.lastCompletedDate === 'string' && isValidCalendarDate(parsed.lastCompletedDate)
        ? parsed.lastCompletedDate
        : null;

    const yesterdayStr = shiftLocalDate(todayStr, -1);
    const streakActive = lastDate === todayStr || lastDate === yesterdayStr;
    const rawStreak = typeof parsed.challengeStreak === 'number' && parsed.challengeStreak >= 0
      ? Math.floor(parsed.challengeStreak)
      : 0;

    const completedToday = lastDate === todayStr;

    return {
      lastCompletedDate: lastDate,
      challengeStreak: streakActive ? rawStreak : 0,
      todayScore: completedToday && typeof parsed.todayScore === 'number' ? parsed.todayScore : null,
      todayTotal: completedToday && typeof parsed.todayTotal === 'number' ? parsed.todayTotal : null,
      missedSubjectsToday:
        completedToday && Array.isArray(parsed.missedSubjectsToday)
          ? parsed.missedSubjectsToday.filter((s): s is string => typeof s === 'string')
          : [],
    };
  } catch {
    return { ...DEFAULT_CHALLENGE_STATE };
  }
}

export function saveDailyChallengeState(state: DailyChallengeState): void {
  try {
    window.localStorage.setItem(DAILY_CHALLENGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetDailyChallengeStorage(): void {
  try {
    window.localStorage.removeItem(DAILY_CHALLENGE_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Records today's Daily Memory Challenge result and updates the consecutive-day challenge streak.
 */
export function completeDailyChallenge(
  prev: DailyChallengeState,
  score: number,
  total: number,
  missedSubjects: string[],
  todayStr: string = getLocalDateString(),
): DailyChallengeState {
  const yesterdayStr = shiftLocalDate(todayStr, -1);
  let nextStreak = prev.challengeStreak;

  if (prev.lastCompletedDate === todayStr) {
    nextStreak = Math.max(1, prev.challengeStreak);
  } else if (prev.lastCompletedDate === yesterdayStr) {
    nextStreak = prev.challengeStreak + 1;
  } else {
    nextStreak = 1;
  }

  const nextState: DailyChallengeState = {
    lastCompletedDate: todayStr,
    challengeStreak: nextStreak,
    todayScore: score,
    todayTotal: total,
    missedSubjectsToday: Array.from(new Set(missedSubjects)),
  };

  saveDailyChallengeState(nextState);
  return nextState;
}

/**
 * Builds a 3-question Daily Memory Challenge from all logged sessions,
 * prioritizing spaced-repetition forgetting-curve intervals (1, 3, 7+ days ago)
 * and low-confidence subjects (<= 3).
 */
export function buildDailyMemoryChallenge(
  sessions: StudySession[],
  todayStr: string = getLocalDateString(),
): DailyMemoryChallengePlan {
  if (sessions.length === 0) {
    const starterQuestions = pickQuizQuestions('Maths', undefined, 3);
    return {
      questions: starterQuestions,
      featuredSubjects: [],
      introPitch:
        'You haven’t logged a session yet, so let’s warm up your brain with a 3-question starter challenge right now.',
    };
  }

  const newestFirst = sortSessionsNewestFirst(sessions);
  const subjectMap = new Map<
    string,
    {
      subject: string;
      mostRecentDate: string;
      latestTopic: string;
      confSum: number;
      count: number;
    }
  >();

  for (const s of newestFirst) {
    const trimmed = s.subject.trim();
    const key = trimmed.toLowerCase();
    const existing = subjectMap.get(key);
    if (!existing) {
      subjectMap.set(key, {
        subject: trimmed,
        mostRecentDate: s.date,
        latestTopic: s.topic,
        confSum: s.confidence,
        count: 1,
      });
    } else {
      existing.confSum += s.confidence;
      existing.count += 1;
    }
  }

  // Score each logged subject by spaced-repetition forgetting curve + low confidence
  const rankedSubjects = Array.from(subjectMap.values())
    .map((entry) => {
      const daysAgo = Math.max(0, diffCalendarDays(entry.mostRecentDate, todayStr));
      const avgConfidence = entry.confSum / entry.count;

      let curveBonus = 10;
      if (daysAgo >= 7) curveBonus = 50;
      else if (daysAgo >= 3) curveBonus = 48;
      else if (daysAgo === 1) curveBonus = 36;
      else if (daysAgo === 2) curveBonus = 32;

      let confidenceBonus = 5;
      if (avgConfidence <= 2) confidenceBonus = 46;
      else if (avgConfidence <= 3) confidenceBonus = 28;
      else if (avgConfidence <= 4) confidenceBonus = 12;

      return {
        subject: entry.subject,
        daysAgo,
        avgConfidence: Math.round(avgConfidence * 10) / 10,
        latestTopic: entry.latestTopic,
        priority: curveBonus + confidenceBonus,
      };
    })
    .sort((a, b) => b.priority - a.priority || b.daysAgo - a.daysAgo);

  const selectedSubjects = rankedSubjects.slice(0, 3);
  const questions: QuizQuestion[] = [];
  const usedIds = new Set<string>();

  // Pick 1 targeted question per top-priority subject first
  for (const item of selectedSubjects) {
    const picked = pickQuizQuestions(item.subject, item.latestTopic, 3);
    const unique = picked.find((q) => !usedIds.has(q.id));
    if (unique) {
      questions.push(unique);
      usedIds.add(unique.id);
    }
  }

  // If student has fewer than 3 distinct subjects, fill remaining slots from top priority subjects
  let cursor = 0;
  while (questions.length < 3 && selectedSubjects.length > 0 && cursor < 6) {
    const item = selectedSubjects[cursor % selectedSubjects.length];
    const pool = pickQuizQuestions(item.subject, item.latestTopic, 6);
    const unique = pool.find((q) => !usedIds.has(q.id));
    if (unique) {
      questions.push(unique);
      usedIds.add(unique.id);
    }
    cursor += 1;
  }

  // Build natural, strict-friendly spoken intro citing actual elapsed days
  const highlights = selectedSubjects.slice(0, 2).map((s) => {
    if (s.daysAgo === 0) return `${s.subject} today`;
    if (s.daysAgo === 1) return `${s.subject} yesterday`;
    return `${s.subject} ${s.daysAgo} days ago`;
  });

  const introPitch =
    highlights.length >= 2
      ? `Hey! Before you forget what you studied in ${highlights[0]} and ${highlights[1]}, let’s knock out your 3-question Daily Memory Challenge right now.`
      : highlights.length === 1
        ? `Hey! Let’s lock in what you studied in ${highlights[0]} with your 3-question Daily Memory Challenge right now.`
        : 'Time for your 3-question Daily Memory Challenge—let’s test what stuck.';

  return {
    questions: questions.slice(0, 3),
    featuredSubjects: selectedSubjects.map(({ subject, daysAgo, avgConfidence, latestTopic }) => ({
      subject,
      daysAgo,
      avgConfidence,
      latestTopic,
    })),
    introPitch,
  };
}
