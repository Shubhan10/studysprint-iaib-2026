import { pickQuizQuestions, QuizQuestion } from '../data/quizBank';
import {
  COMMON_SUBJECTS,
  ConfidenceLevel,
  DashboardMetrics,
  ExamItem,
  SessionFormPrefill,
  StudySession,
} from '../types';
import { normalizeSubjectName, sortExamsSoonestFirst, sortSessionsNewestFirst } from './analytics';
import {
  diffCalendarDays,
  formatCleanHours,
  formatDuration,
  getLocalDateString,
  isValidCalendarDate,
  shiftLocalDate,
} from './dateUtils';
import { generateId } from './storage';

export interface ParsedStudyLog {
  subject?: string;
  topic: string;
  minutes?: number;
  date: string;
  confidence: ConfidenceLevel;
  confidenceDefaulted: boolean;
  rawInput: string;
}

export interface BotActionButton {
  id: string;
  label: string;
  variant: 'primary' | 'secondary';
  type: 'open_log_modal' | 'start_quiz' | 'send_prompt';
  prefill?: SessionFormPrefill;
  subject?: string;
  promptText?: string;
}

export interface QuizQuestionPayload {
  quizId: string;
  question: QuizQuestion;
  questionNumber: number;
  totalQuestions: number;
  selectedIndex?: number;
}

export interface BotMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  createdAt: string;
  parsedLog?: ParsedStudyLog;
  actions?: BotActionButton[];
  quiz?: QuizQuestionPayload;
}

export interface ActiveQuizSession {
  id: string;
  subject: string;
  questions: QuizQuestion[];
  currentIndex: number;
  score: number;
}

export interface BotContext {
  sessions: StudySession[];
  metrics: DashboardMetrics;
  weeklyGoalHours: number;
  exams: ExamItem[];
  existingSubjects: string[];
  todayStr: string;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toTitleCase(str: string): string {
  return str
    .trim()
    .split(/\s+/)
    .map((word) => (word.length > 0 ? word[0].toUpperCase() + word.slice(1) : ''))
    .join(' ');
}

/**
 * Parses a natural-language study log string into structured session fields.
 * Uses local timezone-safe date utilities and case-insensitive subject normalization.
 */
export function parseNaturalStudyLog(
  rawInput: string,
  existingSubjects: string[],
  todayStr: string = getLocalDateString(),
): ParsedStudyLog {
  let working = rawInput.trim();
  let date = todayStr;
  let minutes: number | undefined;
  let confidence: ConfidenceLevel = 3;
  let confidenceDefaulted = true;
  let subject: string | undefined;

  // 1. Parse Date: explicit YYYY-MM-DD, "yesterday", "today", or "N days ago"
  const isoMatch = working.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch && isValidCalendarDate(isoMatch[1])) {
    date = isoMatch[1];
    working = working.replace(isoMatch[0], ' ');
  } else {
    const daysAgoMatch = working.match(/\b(\d+)\s+days?\s+ago\b/i);
    if (daysAgoMatch) {
      const daysAgo = Number(daysAgoMatch[1]);
      if (Number.isInteger(daysAgo) && daysAgo >= 0 && daysAgo <= 365) {
        date = shiftLocalDate(todayStr, -daysAgo);
        working = working.replace(daysAgoMatch[0], ' ');
      }
    } else if (/\byesterday\b/i.test(working)) {
      date = shiftLocalDate(todayStr, -1);
      working = working.replace(/\byesterday\b/gi, ' ');
    } else if (/\btoday\b/i.test(working)) {
      date = todayStr;
      working = working.replace(/\btoday\b/gi, ' ');
    }
  }

  // 2. Parse Confidence: "confidence 4", "conf 4", "rating 3", "3/5", "3 out of 5"
  const confPatterns = [
    /\b(?:confidence|conf|rating|score)\s*(?:is|of|:|=)?\s*([1-5])(?:\s*\/\s*5)?\b/i,
    /\b([1-5])\s*(?:\/|out\s+of)\s*5\b/i,
  ];
  for (const regex of confPatterns) {
    const m = working.match(regex);
    if (m) {
      confidence = Number(m[1]) as ConfidenceLevel;
      confidenceDefaulted = false;
      working = working.replace(m[0], ' ');
      break;
    }
  }

  // 3. Parse Duration: "1h 30m", "1.5 hours", "45 mins", "45m"
  const compoundMatch = working.match(
    /\b(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\s*(?:and\s*)?(\d+)\s*(?:minutes?|mins?|m)\b/i,
  );
  if (compoundMatch) {
    const hrs = Number(compoundMatch[1]);
    const mins = Number(compoundMatch[2]);
    const total = Math.round(hrs * 60 + mins);
    if (total >= 1 && total <= 1440) {
      minutes = total;
      working = working.replace(compoundMatch[0], ' ');
    }
  } else {
    const hoursMatch = working.match(/\b(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|hr|h)\b/i);
    if (hoursMatch) {
      const hrs = Number(hoursMatch[1]);
      const total = Math.round(hrs * 60);
      if (total >= 1 && total <= 1440) {
        minutes = total;
        working = working.replace(hoursMatch[0], ' ');
      }
    } else {
      const minsMatch = working.match(/\b(\d+)\s*(?:minutes?|mins?|min|m)\b/i);
      if (minsMatch) {
        const total = Number(minsMatch[1]);
        if (Number.isInteger(total) && total >= 1 && total <= 1440) {
          minutes = total;
          working = working.replace(minsMatch[0], ' ');
        }
      }
    }
  }

  // 4. Match Subject case-insensitively against existing subjects + presets (longest first)
  const candidateMap = new Map<string, string>();
  for (const s of [...existingSubjects, ...COMMON_SUBJECTS]) {
    const trimmed = s.trim();
    if (trimmed && !candidateMap.has(trimmed.toLowerCase())) {
      candidateMap.set(trimmed.toLowerCase(), trimmed);
    }
  }
  const allKnownSubjects = Array.from(candidateMap.values()).sort((a, b) => b.length - a.length);

  // Common shorthand aliases
  const aliasTargets: Array<{ regex: RegExp; canonical: string }> = [
    { regex: /\bmath\b/i, canonical: normalizeSubjectName('Maths', existingSubjects) },
    { regex: /\bcs\b/i, canonical: normalizeSubjectName('Computer Science', existingSubjects) },
  ];

  for (const known of allKnownSubjects) {
    const regex = new RegExp(`\\b${escapeRegExp(known)}\\b`, 'i');
    const match = working.match(regex);
    if (match) {
      subject = normalizeSubjectName(known, existingSubjects);
      working = working.replace(match[0], ' ');
      break;
    }
  }

  if (!subject) {
    for (const alias of aliasTargets) {
      const match = working.match(alias.regex);
      if (match) {
        subject = alias.canonical;
        working = working.replace(match[0], ' ');
        break;
      }
    }
  }

  // 5. Clean remaining text into a crisp topic (or infer custom subject if logging with duration)
  let cleanedTopic = working
    .replace(
      /^(?:please\s+)?(?:i\s+)?(?:just\s+)?(?:want\s+to\s+)?(?:log|record|add|save|studied|study|revised|revise|practiced|practised|did|finished|completed)\b/gi,
      ' ',
    )
    .replace(/\b(?:a\s+)?(?:study\s+)?session\b/gi, ' ')
    .replace(/[,;]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Strip dangling prepositions at the start or end without breaking phrases like "Laws of Motion"
  cleanedTopic = cleanedTopic
    .replace(/^(?:(?:for|on|about|of|with|at|in)\s+)+/i, '')
    .replace(/(?:\s+(?:for|on|about|of|with|at|in))+$/i, '')
    .trim();

  let topic = cleanedTopic;

  // If duration was found and no known subject matched, promote first word of leftover text to custom subject
  if (!subject && minutes !== undefined && cleanedTopic.length > 0) {
    const parts = cleanedTopic.split(' ');
    subject = normalizeSubjectName(toTitleCase(parts[0]), existingSubjects);
    topic = parts.slice(1).join(' ').trim();
  }

  if (topic.length > 0) {
    topic = topic.charAt(0).toUpperCase() + topic.slice(1);
  }

  return {
    subject,
    topic,
    minutes,
    date,
    confidence,
    confidenceDefaulted,
    rawInput,
  };
}

function findPrimaryNeglectedSubject(ctx: BotContext): { subject: string; days: number } | null {
  const alert = ctx.metrics.smartAlerts.find((a) => a.type === 'inactivity' && a.subject);
  if (!alert || !alert.subject) return null;
  const match = alert.message.match(/for\s+(\d+)\s+days/i);
  return {
    subject: alert.subject,
    days: match ? Number(match[1]) : 3,
  };
}

function findSoonestUpcomingExam(ctx: BotContext): { exam: ExamItem; daysLeft: number } | null {
  const upcoming = sortExamsSoonestFirst(
    ctx.exams.filter((e) => diffCalendarDays(ctx.todayStr, e.date) >= 0),
  );
  if (upcoming.length === 0) return null;
  const exam = upcoming[0];
  return { exam, daysLeft: diffCalendarDays(ctx.todayStr, exam.date) };
}

function getLatestTopicForSubject(sessions: StudySession[], subject: string): string | undefined {
  const sorted = sortSessionsNewestFirst(sessions);
  const found = sorted.find(
    (s) => s.subject.trim().toLowerCase() === subject.trim().toLowerCase() && s.topic.trim(),
  );
  return found?.topic;
}

/**
 * Generates SprintBot's grounded initial greeting based on live dashboard metrics.
 */
export function buildWelcomeMessage(ctx: BotContext): BotMessage {
  const { metrics, sessions, todayStr } = ctx;
  const todaySessions = sortSessionsNewestFirst(sessions).filter((s) => s.date === todayStr);
  const neglected = findPrimaryNeglectedSubject(ctx);
  const weakest = metrics.weakestSubject;

  const lines: string[] = [];

  if (todaySessions.length > 0) {
    const latest = todaySessions[0];
    lines.push(
      `Nice job putting in ${formatDuration(latest.minutes)} on ${latest.subject} today—that keeps your ${metrics.studyStreak}-day streak alive.`,
    );
  } else if (metrics.studyStreak > 0) {
    lines.push(
      `Hey! You’re sitting on a ${metrics.studyStreak}-day streak, but you haven’t logged anything today yet.`,
    );
  } else {
    lines.push('Hey! I’m SprintBot—your study coach. Zero fluff, let’s get you moving.');
  }

  if (neglected) {
    lines.push(
      `Still, you’ve been dodging ${neglected.subject} for ${neglected.days} days now. It’s not going to revise itself.`,
    );
  } else if (weakest && weakest.avgConfidence <= 2.5) {
    lines.push(
      `${weakest.subject} is sitting at ${weakest.avgConfidence.toFixed(1)}/5 confidence—we need to fix that before it snowballs.`,
    );
  } else if (!metrics.isGoalAchieved) {
    lines.push(
      `You’re ${formatCleanHours(metrics.remainingHours)} hours short of this week’s ${formatCleanHours(ctx.weeklyGoalHours)}-hour target.`,
    );
  } else {
    lines.push(
      `You already crushed your ${formatCleanHours(ctx.weeklyGoalHours)}-hour weekly target—impressive discipline!`,
    );
  }

  const targetSubject = neglected?.subject ?? weakest?.subject;
  lines.push(
    targetSubject
      ? `Want to knock out a quick 3-question quiz on ${targetSubject} right now, or log a revision session?`
      : 'Tell me what you studied in plain English to log it, or tap a quick action below.',
  );

  const actions: BotActionButton[] = [];
  if (targetSubject) {
    actions.push({
      id: generateId('act'),
      label: `Quiz on ${targetSubject}`,
      variant: 'primary',
      type: 'start_quiz',
      subject: targetSubject,
    });
    actions.push({
      id: generateId('act'),
      label: `Log ${targetSubject}`,
      variant: 'secondary',
      type: 'open_log_modal',
      prefill: { subject: targetSubject, date: todayStr },
    });
  }

  return {
    id: generateId('msg'),
    sender: 'bot',
    text: lines.join(' '),
    createdAt: new Date().toISOString(),
    actions: actions.length > 0 ? actions : undefined,
  };
}

/**
 * Generates a live status report grounded in 7-day hours, goal gap, neglected/weakest subjects, and upcoming exams.
 */
export function buildStatusReply(ctx: BotContext): BotMessage {
  const { metrics, weeklyGoalHours, todayStr } = ctx;
  const neglectedAlerts = metrics.smartAlerts.filter((a) => a.type === 'inactivity' && a.subject);
  const weakest = metrics.weakestSubject;
  const soonestExam = findSoonestUpcomingExam(ctx);

  const parts: string[] = [];

  if (metrics.isGoalAchieved) {
    parts.push(
      `You’ve logged ${formatCleanHours(metrics.last7DaysHours)} of ${formatCleanHours(
        weeklyGoalHours,
      )} hrs this week—target met, nice work!`,
    );
  } else {
    parts.push(
      `You’re at ${formatCleanHours(metrics.last7DaysHours)} / ${formatCleanHours(
        weeklyGoalHours,
      )} hrs over the last 7 days, which leaves you ${formatCleanHours(
        metrics.remainingHours,
      )} hours short.`,
    );
  }

  if (neglectedAlerts.length > 0) {
    const names = neglectedAlerts.map((a) => a.subject).join(' and ');
    parts.push(
      `No excuses here: you’ve neglected ${names} for 3+ days and need a refresher.`,
    );
  }

  if (weakest) {
    parts.push(
      `Your weakest subject is ${weakest.subject} (avg ${weakest.avgConfidence.toFixed(
        1,
      )}/5)—give it real focus next.`,
    );
  }

  if (soonestExam && soonestExam.daysLeft <= 14) {
    const dayPhrase =
      soonestExam.daysLeft === 0
        ? 'today'
        : soonestExam.daysLeft === 1
          ? 'tomorrow'
          : `in ${soonestExam.daysLeft} days`;
    parts.push(
      `Heads up: ${soonestExam.exam.name} (${soonestExam.exam.subject}) is ${dayPhrase}.`,
    );
  }

  const focusSubject = neglectedAlerts[0]?.subject ?? weakest?.subject;
  const actions: BotActionButton[] = [];
  if (focusSubject) {
    actions.push({
      id: generateId('act'),
      label: `Start ${focusSubject} Quiz`,
      variant: 'primary',
      type: 'start_quiz',
      subject: focusSubject,
    });
    actions.push({
      id: generateId('act'),
      label: `Log ${focusSubject} Revision`,
      variant: 'secondary',
      type: 'open_log_modal',
      prefill: { subject: focusSubject, minutes: 30, date: todayStr },
    });
  }

  return {
    id: generateId('msg'),
    sender: 'bot',
    text: parts.join(' '),
    createdAt: new Date().toISOString(),
    actions: actions.length > 0 ? actions : undefined,
  };
}

/**
 * Generates a strict-yet-encouraging motivation pep talk tied to live metrics.
 */
export function buildMotivationReply(ctx: BotContext): BotMessage {
  const { metrics, todayStr } = ctx;
  const soonestExam = findSoonestUpcomingExam(ctx);
  const targetSubject = findPrimaryNeglectedSubject(ctx)?.subject ?? metrics.weakestSubject?.subject;

  const lines: string[] = [];

  if (metrics.studyStreak > 0) {
    lines.push(
      `I get that you’re tired, but you’ve already built a ${metrics.studyStreak}-day streak—don’t throw that away for ten minutes of scrolling.`,
    );
  } else {
    lines.push(
      'Starting is always the hardest part, and waiting to "feel motivated" is just procrastination in disguise.',
    );
  }

  if (!metrics.isGoalAchieved) {
    lines.push(
      `You only need ${formatCleanHours(metrics.remainingHours)} more hours to hit your weekly target, and even one honest 25-minute sprint makes a real dent.`,
    );
  } else {
    lines.push(
      'You already proved you can hit your weekly target—now protect that edge with one crisp revision block.',
    );
  }

  if (soonestExam && soonestExam.daysLeft <= 14) {
    lines.push(
      `${soonestExam.exam.name} is ${soonestExam.daysLeft === 0 ? 'today' : `in ${soonestExam.daysLeft} days`}—future you will thank you for showing up right now.`,
    );
  } else {
    lines.push('Set a 15-minute timer, close extra tabs, and get one small win on the board.');
  }

  const actions: BotActionButton[] = [];
  if (targetSubject) {
    actions.push({
      id: generateId('act'),
      label: `Quick ${targetSubject} Quiz`,
      variant: 'primary',
      type: 'start_quiz',
      subject: targetSubject,
    });
  }
  actions.push({
    id: generateId('act'),
    label: 'Log a 15m Sprint',
    variant: 'secondary',
    type: 'open_log_modal',
    prefill: { subject: targetSubject, minutes: 15, date: todayStr },
  });

  return {
    id: generateId('msg'),
    sender: 'bot',
    text: lines.join(' '),
    createdAt: new Date().toISOString(),
    actions,
  };
}

/**
 * Starts a 3-question interactive quiz session for the chosen or highest-priority subject.
 */
export function createQuizStart(
  ctx: BotContext,
  requestedSubject?: string,
): { quiz: ActiveQuizSession; messages: BotMessage[] } {
  const neglected = findPrimaryNeglectedSubject(ctx);
  const weakest = ctx.metrics.weakestSubject;
  const newestSession = sortSessionsNewestFirst(ctx.sessions)[0];

  const chosenSubject = requestedSubject
    ? normalizeSubjectName(requestedSubject, ctx.existingSubjects)
    : weakest && weakest.avgConfidence <= 2.5
      ? weakest.subject
      : neglected?.subject ?? weakest?.subject ?? newestSession?.subject ?? 'Maths';

  const recentTopic = getLatestTopicForSubject(ctx.sessions, chosenSubject);
  const questions = pickQuizQuestions(chosenSubject, recentTopic, 3);
  const quizId = generateId('quiz');

  const quiz: ActiveQuizSession = {
    id: quizId,
    subject: chosenSubject,
    questions,
    currentIndex: 0,
    score: 0,
  };

  const reason = requestedSubject
    ? `Alright, ${chosenSubject} it is—no peeking at notes.`
    : neglected && neglected.subject.toLowerCase() === chosenSubject.toLowerCase()
      ? `You’ve left ${chosenSubject} untouched for ${neglected.days} days, so let’s test what actually stuck.`
      : weakest && weakest.subject.toLowerCase() === chosenSubject.toLowerCase()
        ? `${chosenSubject} is your lowest-confidence subject (${weakest.avgConfidence.toFixed(1)}/5)—let’s sharpen it right now.`
        : `Let’s run a quick 3-question check on ${chosenSubject}.`;

  const introMessage: BotMessage = {
    id: generateId('msg'),
    sender: 'bot',
    text: `${reason} Three quick questions—pick A, B, C, or D.`,
    createdAt: new Date().toISOString(),
    quiz: {
      quizId,
      question: questions[0],
      questionNumber: 1,
      totalQuestions: questions.length,
    },
  };

  return { quiz, messages: [introMessage] };
}

/**
 * Evaluates a clicked quiz option and either advances to the next question or finishes with a score & Log Revision CTA.
 */
export function evaluateQuizAnswer(
  activeQuiz: ActiveQuizSession,
  selectedIndex: number,
  todayStr: string,
): { nextQuiz: ActiveQuizSession | null; reply: BotMessage } {
  const currentQ = activeQuiz.questions[activeQuiz.currentIndex];
  const isCorrect = selectedIndex === currentQ.correctIndex;
  const updatedScore = activeQuiz.score + (isCorrect ? 1 : 0);
  const correctLetter = ['A', 'B', 'C', 'D'][currentQ.correctIndex];

  const feedbackLead = isCorrect
    ? `Spot on! ${currentQ.explanation}`
    : `Not quite—the right answer is ${correctLetter}. ${currentQ.explanation} Make sure you lock that in.`;

  const nextIndex = activeQuiz.currentIndex + 1;
  if (nextIndex < activeQuiz.questions.length) {
    const nextQuiz: ActiveQuizSession = {
      ...activeQuiz,
      currentIndex: nextIndex,
      score: updatedScore,
    };

    return {
      nextQuiz,
      reply: {
        id: generateId('msg'),
        sender: 'bot',
        text: feedbackLead,
        createdAt: new Date().toISOString(),
        quiz: {
          quizId: activeQuiz.id,
          question: activeQuiz.questions[nextIndex],
          questionNumber: nextIndex + 1,
          totalQuestions: activeQuiz.questions.length,
        },
      },
    };
  }

  // Quiz Complete (3/3 finished)
  const total = activeQuiz.questions.length;
  const verdict =
    updatedScore === total
      ? `Final score: ${updatedScore}/${total}! Clean sweep—you clearly know your ${activeQuiz.subject} fundamentals.`
      : updatedScore === total - 1
        ? `Final score: ${updatedScore}/${total}. Solid work, though that missed question shows why quick active recall matters.`
        : `Final score: ${updatedScore}/${total}. I’m going to be straight with you—${activeQuiz.subject} needs real review time today, not guesswork.`;

  const suggestedConfidence: ConfidenceLevel =
    updatedScore === total ? 4 : updatedScore >= 2 ? 3 : 2;

  return {
    nextQuiz: null,
    reply: {
      id: generateId('msg'),
      sender: 'bot',
      text: `${feedbackLead} ${verdict} Want to bank this as a 10-minute revision session?`,
      createdAt: new Date().toISOString(),
      actions: [
        {
          id: generateId('act'),
          label: 'Log 10m Revision',
          variant: 'primary',
          type: 'open_log_modal',
          prefill: {
            subject: activeQuiz.subject,
            minutes: 10,
            date: todayStr,
            topic: `${activeQuiz.subject} Active-Recall Quiz (${updatedScore}/${total})`,
            confidence: suggestedConfidence,
          },
        },
        {
          id: generateId('act'),
          label: 'Quiz Another Round',
          variant: 'secondary',
          type: 'start_quiz',
          subject: activeQuiz.subject,
        },
      ],
    },
  };
}

function extractRequestedQuizSubject(input: string, existingSubjects: string[]): string | undefined {
  const candidates = Array.from(
    new Set([...existingSubjects, ...COMMON_SUBJECTS].map((s) => s.trim()).filter(Boolean)),
  ).sort((a, b) => b.length - a.length);

  for (const subj of candidates) {
    if (new RegExp(`\\b${escapeRegExp(subj)}\\b`, 'i').test(input)) {
      return subj;
    }
  }
  if (/\bmath\b/i.test(input)) return 'Maths';
  if (/\bcs\b/i.test(input)) return 'Computer Science';

  const onMatch = input.match(/\b(?:on|about|for)\s+([a-zA-Z][a-zA-Z\s]{1,24})$/i);
  if (onMatch) {
    return toTitleCase(onMatch[1]);
  }
  return undefined;
}

/**
 * Main conversational router for SprintBot (100% client-side, deterministic + human tone).
 */
export function handleUserChatInput(
  rawText: string,
  ctx: BotContext,
): { messages: BotMessage[]; startedQuiz?: ActiveQuizSession } {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  // 1. Bare "Log a Session" prompt (from quick-action chip)
  if (/^log\s+a\s+session$/i.test(text) || /^log\s+session$/i.test(text)) {
    return {
      messages: [
        {
          id: generateId('msg'),
          sender: 'bot',
          text: 'Drop your session in plain English—for example: "Log Science Chemical Reactions 40 mins today confidence 4"—and I’ll refine it for your approval before anything is saved.',
          createdAt: new Date().toISOString(),
          actions: [
            {
              id: generateId('act'),
              label: 'Open Blank Log Form',
              variant: 'secondary',
              type: 'open_log_modal',
              prefill: { date: ctx.todayStr },
            },
          ],
        },
      ],
    };
  }

  // 2. Quiz intent
  if (/\b(quiz|test me|challenge me|mcq|flashcard)\b/i.test(lower)) {
    const requestedSubject = extractRequestedQuizSubject(text, ctx.existingSubjects);
    const { quiz, messages } = createQuizStart(ctx, requestedSubject);
    return { messages, startedQuiz: quiz };
  }

  // 3. Motivation intent
  if (
    /\b(motivat|tired|lazy|procrastinat|burnout|burnt out|unfocused|stuck|don'?t feel like|exhausted|pep talk)\b/i.test(
      lower,
    )
  ) {
    return { messages: [buildMotivationReply(ctx)] };
  }

  // 4. Status / Guidance intent
  if (
    /\b(my status|status|how am i doing|progress|guide me|what should i study|summary|report|check[- ]?in|plan)\b/i.test(
      lower,
    )
  ) {
    return { messages: [buildStatusReply(ctx)] };
  }

  // 5. Natural-Language Study Log intent
  const looksLikeLogIntent =
    /\b(log|record|studied|revised|practiced|practised|did|finished|completed)\b/i.test(lower) ||
    /\b\d+(?:\.\d+)?\s*(?:mins?|minutes?|m|hrs?|hours?|h)\b/i.test(lower);

  if (looksLikeLogIntent) {
    const parsed = parseNaturalStudyLog(text, ctx.existingSubjects, ctx.todayStr);

    if (!parsed.subject && !parsed.minutes) {
      return {
        messages: [
          {
            id: generateId('msg'),
            sender: 'bot',
            text: 'I need at least the subject and how long you studied—like "Log History Timelines 30 mins today confidence 3". Give me both and I’ll prep your form.',
            createdAt: new Date().toISOString(),
          },
        ],
      };
    }

    if (!parsed.subject) {
      return {
        messages: [
          {
            id: generateId('msg'),
            sender: 'bot',
            text: `Got the ${formatDuration(parsed.minutes ?? 0)}, nice work—but which subject was that for? Reply with the full line (e.g., "Log Science ${parsed.minutes} mins today") and I’ll prep it for approval.`,
            createdAt: new Date().toISOString(),
          },
        ],
      };
    }

    if (!parsed.minutes) {
      return {
        messages: [
          {
            id: generateId('msg'),
            sender: 'bot',
            text: `Caught ${parsed.subject}${parsed.topic ? ` (${parsed.topic})` : ''}, but how many minutes did you actually put in? Tell me the duration—like "45 mins"—and I’ll build the log card.`,
            createdAt: new Date().toISOString(),
          },
        ],
      };
    }

    const confNote = parsed.confidenceDefaulted
      ? ' I defaulted confidence to 3/5 since you didn’t mention it—adjust it in the form if needed.'
      : '';

    return {
      messages: [
        {
          id: generateId('msg'),
          sender: 'bot',
          text: `Solid session! I’ve refined your log below—review it and approve in the Log Form so it updates your dashboard.${confNote}`,
          createdAt: new Date().toISOString(),
          parsedLog: parsed,
        },
      ],
    };
  }

  // 6. Grounded fallback steering back to real study action
  const neglected = findPrimaryNeglectedSubject(ctx);
  const weakest = ctx.metrics.weakestSubject;
  const nudge = neglected
    ? `Right now your biggest priority is ${neglected.subject} (${neglected.days} days untouched).`
    : weakest
      ? `Right now ${weakest.subject} (avg ${weakest.avgConfidence.toFixed(1)}/5) deserves your focus.`
      : `You have ${formatCleanHours(ctx.metrics.remainingHours)} hrs left on this week’s goal.`;

  return {
    messages: [
      {
        id: generateId('msg'),
        sender: 'bot',
        text: `I’m all about keeping your study plan on track. ${nudge} Ask for "My Status", type a session like "Log Maths Algebra 45 mins today confidence 4", or tap "Quiz Me" to test your recall.`,
        createdAt: new Date().toISOString(),
      },
    ],
  };
}
