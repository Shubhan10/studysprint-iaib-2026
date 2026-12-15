import {
  Brain,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  Home,
  Mic,
  MicOff,
  Moon,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  FormEvent,
  PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { QuizQuestion } from '../data/quizBank';
import {
  CONFIDENCE_LEVELS,
  ConfidenceLevel,
  DashboardMetrics,
  ExamItem,
  SessionFormPrefill,
  StudySession,
} from '../types';
import { sortSessionsNewestFirst } from '../utils/analytics';
import {
  BotActionButton,
  BotContext,
  buildMotivationReply,
  buildStatusReply,
  buildWelcomeMessage,
  createQuizStart,
  handleUserChatInput,
  ParsedStudyLog,
  parseNaturalStudyLog,
} from '../utils/coachBot';
import { formatDisplayDate, formatDuration } from '../utils/dateUtils';
import {
  buildDailyMemoryChallenge,
  completeDailyChallenge,
  DailyChallengeState,
  loadDailyChallengeState,
} from '../utils/spacedChallenge';
import { generateId } from '../utils/storage';
import { getSubjectColor } from '../utils/subjectColors';
import {
  createVoiceListener,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  parseSpokenQuizChoice,
  speakText,
  stopSpeaking,
  VoiceListenerHandle,
} from '../utils/voiceCoach';
import { BuddyMood, SprintBuddyAvatar } from './SprintBuddyAvatar';

interface SprintBotWidgetProps {
  sessions: StudySession[];
  metrics: DashboardMetrics;
  weeklyGoalHours: number;
  exams: ExamItem[];
  existingSubjects: string[];
  todayStr: string;
  lastLoggedSession: StudySession | null;
  challengeResetVersion: number;
  onOpenLogModal: (prefill?: SessionFormPrefill) => void;
}

type AnchorMode = 'dock' | 'smart-alerts' | 'weakest-subject' | 'custom';

interface MascotQuizState {
  mode: 'daily' | 'quick';
  subjectLabel: string;
  questions: QuizQuestion[];
  currentIndex: number;
  score: number;
  selectedIndex: number | null;
  missedSubjects: string[];
  feedbackText: string | null;
  completed: boolean;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const MASCOT_DESKTOP_SIZE = 72;
const MASCOT_MOBILE_SIZE = 60;
const BUBBLE_DESKTOP_WIDTH = 368;

function clamp(val: number, min: number, max: number): number {
  return Math.min(Math.max(val, min), Math.max(min, max));
}

function getViewportSize(): { width: number; height: number } {
  if (typeof window === 'undefined') return { width: 1280, height: 800 };
  return { width: window.innerWidth, height: window.innerHeight };
}

function getDockPosition(vpWidth: number, vpHeight: number, isSleeping: boolean): { x: number; y: number } {
  const isMobile = vpWidth < 768;
  const size = isSleeping ? 48 : isMobile ? MASCOT_MOBILE_SIZE : MASCOT_DESKTOP_SIZE;
  const rightMargin = isMobile ? 16 : 24;
  const bottomMargin = isMobile ? 76 : 24;
  return {
    x: clamp(vpWidth - size - rightMargin, 12, vpWidth - size - 12),
    y: clamp(vpHeight - size - bottomMargin, 12, vpHeight - size - bottomMargin),
  };
}

function computeAnchorPosition(
  anchor: AnchorMode,
  customPos: { x: number; y: number } | null,
  vpWidth: number,
  vpHeight: number,
  isSleeping: boolean,
): { x: number; y: number } {
  const isMobile = vpWidth < 768;
  const size = isSleeping ? 48 : isMobile ? MASCOT_MOBILE_SIZE : MASCOT_DESKTOP_SIZE;
  const minBottom = isMobile ? 76 : 16;

  if (isSleeping) {
    return getDockPosition(vpWidth, vpHeight, true);
  }

  if (anchor === 'custom' && customPos) {
    return {
      x: clamp(customPos.x, 12, vpWidth - size - 12),
      y: clamp(customPos.y, 12, vpHeight - size - minBottom),
    };
  }

  // On desktop, smoothly glide near Smart Alerts or Weakest Subject cards when present in viewport
  if (!isMobile && (anchor === 'smart-alerts' || anchor === 'weakest-subject')) {
    const el = document.querySelector(`[data-buddy-anchor="${anchor}"]`);
    if (el) {
      const rect = el.getBoundingClientRect();
      const visibleInViewport = rect.bottom > 90 && rect.top < vpHeight - 90;
      if (visibleInViewport) {
        const targetX = clamp(rect.right - size + 14, 16, vpWidth - size - 16);
        const targetY = clamp(rect.top + 8, 76, vpHeight - size - 24);
        return { x: targetX, y: targetY };
      }
    }
  }

  return getDockPosition(vpWidth, vpHeight, false);
}

export function SprintBotWidget({
  sessions,
  metrics,
  weeklyGoalHours,
  exams,
  existingSubjects,
  todayStr,
  lastLoggedSession,
  challengeResetVersion,
  onOpenLogModal,
}: SprintBotWidgetProps) {
  const [viewport, setViewport] = useState(getViewportSize);
  const [anchor, setAnchor] = useState<AnchorMode>('dock');
  const [customPos, setCustomPos] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [isSleeping, setIsSleeping] = useState(false);
  const [isBubbleOpen, setIsBubbleOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );

  const [voiceActivated, setVoiceActivated] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceModeHint, setVoiceModeHint] = useState<'general' | 'log'>('general');

  const [mood, setMood] = useState<BuddyMood>('idle');
  const [caption, setCaption] = useState<string>('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [parsedLogCard, setParsedLogCard] = useState<ParsedStudyLog | null>(null);
  const [bubbleActions, setBubbleActions] = useState<BotActionButton[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<MascotQuizState | null>(null);
  const [textInput, setTextInput] = useState('');

  const [dailyChallengeState, setDailyChallengeState] = useState<DailyChallengeState>(() =>
    loadDailyChallengeState(todayStr),
  );

  const listenerRef = useRef<VoiceListenerHandle | null>(null);
  const lastHandledSessionIdRef = useRef<string | null>(lastLoggedSession?.id ?? null);
  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const voiceActivatedRef = useRef(voiceActivated);
  const isMutedRef = useRef(isMuted);

  useEffect(() => {
    voiceActivatedRef.current = voiceActivated;
  }, [voiceActivated]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  // Reload Daily Challenge state if calendar date changes or user resets/clears data
  useEffect(() => {
    setDailyChallengeState(loadDailyChallengeState(todayStr));
  }, [todayStr, challengeResetVersion]);

  // Keep viewport measurements synced on resize for safe clamping
  useEffect(() => {
    function handleResize() {
      setViewport(getViewportSize());
    }
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Cleanup speech & recognition on unmount
  useEffect(() => {
    return () => {
      stopSpeaking();
      listenerRef.current?.stop();
    };
  }, []);

  const botContext: BotContext = useMemo(
    () => ({
      sessions,
      metrics,
      weeklyGoalHours,
      exams,
      existingSubjects,
      todayStr,
    }),
    [sessions, metrics, weeklyGoalHours, exams, existingSubjects, todayStr],
  );

  const isDailyChallengeReady =
    sessions.length > 0 && dailyChallengeState.lastCompletedDate !== todayStr;

  const activeAlertCount = useMemo(
    () => metrics.smartAlerts.filter((a) => a.type !== 'goal_achieved').length,
    [metrics.smartAlerts],
  );

  const speechSupported = useMemo(() => isSpeechSynthesisSupported(), []);
  const recognitionSupported = useMemo(() => isSpeechRecognitionSupported(), []);

  const say = useCallback(
    (
      text: string,
      options?: {
        moodAfter?: BuddyMood;
        forceSpeak?: boolean;
      },
    ) => {
      setCaption(text);
      setStatusNotice(null);
      const nextMood = options?.moodAfter ?? 'idle';

      const canSpeak =
        speechSupported &&
        !isMutedRef.current &&
        (options?.forceSpeak || voiceActivatedRef.current);

      if (canSpeak) {
        setMood('speaking');
        setIsSpeaking(true);
        const started = speakText(text, {
          onStart: () => {
            setIsSpeaking(true);
            setMood('speaking');
          },
          onEnd: () => {
            setIsSpeaking(false);
            setMood(nextMood);
          },
          onError: () => {
            setIsSpeaking(false);
            setMood(nextMood);
          },
        });
        if (!started) {
          setIsSpeaking(false);
          setMood(nextMood);
        }
      } else {
        setIsSpeaking(false);
        setMood(nextMood);
      }
    },
    [speechSupported],
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (next) {
        stopSpeaking();
        setIsSpeaking(false);
        setMood('idle');
      }
      return next;
    });
  }, []);

  const speakCurrentQuestion = useCallback(
    (q: QuizQuestion, number: number, total: number, prefix?: string) => {
      const spoken = [
        prefix,
        `Question ${number} of ${total}, ${q.subject}.`,
        q.prompt,
        `Option A: ${q.options[0]}. Option B: ${q.options[1]}. Option C: ${q.options[2]}. Option D: ${q.options[3]}.`,
      ]
        .filter(Boolean)
        .join(' ');
      say(spoken, { moodAfter: 'idle', forceSpeak: !isMutedRef.current && voiceActivatedRef.current });
    },
    [say],
  );

  // Start the 3-question Daily Memory Challenge (spaced repetition)
  const startDailyChallenge = useCallback(
    (activateAudio = true) => {
      if (activateAudio) setVoiceActivated(true);
      setIsSleeping(false);
      setIsBubbleOpen(true);
      setParsedLogCard(null);
      setBubbleActions([]);

      const plan = buildDailyMemoryChallenge(sessions, todayStr);
      const firstQ = plan.questions[0];

      setAnchor((prev) => (prev === 'custom' ? 'custom' : 'weakest-subject'));
      setActiveQuiz({
        mode: 'daily',
        subjectLabel: 'Daily Memory Challenge',
        questions: plan.questions,
        currentIndex: 0,
        score: 0,
        selectedIndex: null,
        missedSubjects: [],
        feedbackText: null,
        completed: false,
      });

      if (firstQ) {
        const spokenIntro = `${plan.introPitch} Question 1 of ${plan.questions.length}: ${firstQ.prompt}`;
        setCaption(plan.introPitch);
        if (speechSupported && !isMutedRef.current && (activateAudio || voiceActivatedRef.current)) {
          setMood('speaking');
          setIsSpeaking(true);
          speakText(spokenIntro, {
            onStart: () => {
              setIsSpeaking(true);
              setMood('speaking');
            },
            onEnd: () => {
              setIsSpeaking(false);
              setMood('strict');
            },
            onError: () => {
              setIsSpeaking(false);
              setMood('strict');
            },
          });
        } else {
          setMood('strict');
        }
      }
    },
    [sessions, todayStr, speechSupported],
  );

  // Start Quick Quiz (defaults to most recently logged session or specified subject)
  const startQuickQuiz = useCallback(
    (requestedSubject?: string, activateAudio = true) => {
      if (activateAudio) setVoiceActivated(true);
      setIsSleeping(false);
      setIsBubbleOpen(true);
      setParsedLogCard(null);
      setBubbleActions([]);

      const newest = sortSessionsNewestFirst(sessions)[0];
      const targetSubject =
        requestedSubject ?? newest?.subject ?? metrics.weakestSubject?.subject ?? 'Maths';

      const { quiz, messages } = createQuizStart(botContext, targetSubject);
      const introText = messages[0]?.text ?? `Quick 3-question recall quiz on ${quiz.subject}.`;

      setAnchor((prev) => (prev === 'custom' ? 'custom' : 'weakest-subject'));
      setActiveQuiz({
        mode: 'quick',
        subjectLabel: `${quiz.subject} Recall Quiz`,
        questions: quiz.questions,
        currentIndex: 0,
        score: 0,
        selectedIndex: null,
        missedSubjects: [],
        feedbackText: null,
        completed: false,
      });

      const firstQ = quiz.questions[0];
      setCaption(introText);
      if (firstQ && speechSupported && !isMutedRef.current && (activateAudio || voiceActivatedRef.current)) {
        setMood('speaking');
        setIsSpeaking(true);
        speakText(`${introText} Question 1: ${firstQ.prompt}`, {
          onStart: () => {
            setIsSpeaking(true);
            setMood('speaking');
          },
          onEnd: () => {
            setIsSpeaking(false);
            setMood('idle');
          },
          onError: () => {
            setIsSpeaking(false);
            setMood('idle');
          },
        });
      } else {
        setMood('idle');
      }
    },
    [sessions, metrics.weakestSubject, botContext, speechSupported],
  );

  // Answer current quiz question (from button tap OR spoken "Option A/B/C/D")
  const handleSelectQuizOption = useCallback(
    (optionIndex: number) => {
      if (!activeQuiz || activeQuiz.completed || activeQuiz.selectedIndex !== null) return;

      const currentQ = activeQuiz.questions[activeQuiz.currentIndex];
      const isCorrect = optionIndex === currentQ.correctIndex;
      const correctLetter = OPTION_LETTERS[currentQ.correctIndex];
      const nextScore = activeQuiz.score + (isCorrect ? 1 : 0);
      const nextMissed = isCorrect
        ? activeQuiz.missedSubjects
        : [...activeQuiz.missedSubjects, currentQ.subject];

      const feedback = isCorrect
        ? `Spot on! ${currentQ.explanation}`
        : `Not quite—it’s ${correctLetter}. ${currentQ.explanation} Lock that in!`;

      const isLast = activeQuiz.currentIndex + 1 >= activeQuiz.questions.length;

      if (isLast) {
        const total = activeQuiz.questions.length;
        let updatedStreak = dailyChallengeState.challengeStreak;

        if (activeQuiz.mode === 'daily') {
          const nextState = completeDailyChallenge(
            dailyChallengeState,
            nextScore,
            total,
            nextMissed,
            todayStr,
          );
          setDailyChallengeState(nextState);
          updatedStreak = nextState.challengeStreak;
        }

        const revisionSubject =
          nextMissed[0] ?? currentQ.subject ?? metrics.weakestSubject?.subject ?? 'Maths';

        const finalMessage =
          activeQuiz.mode === 'daily'
            ? nextScore === total
              ? `Boom! ${nextScore}/${total} on today’s Daily Memory Challenge—that’s a ${updatedStreak}-day challenge streak! Your recall is sharp.`
              : `${feedback} Daily Memory Challenge done: ${nextScore}/${total} (${updatedStreak}-day streak). Let’s log a quick 10-minute ${revisionSubject} revision so those concepts stick.`
            : nextScore === total
              ? `Clean sweep—${nextScore}/${total}! You actually know your ${currentQ.subject} material.`
              : `${feedback} Final score: ${nextScore}/${total}. Don’t skip a 10-minute ${revisionSubject} review today.`;

        const suggestedConfidence: ConfidenceLevel =
          nextScore === total ? 4 : nextScore >= 2 ? 3 : 2;

        setActiveQuiz({
          ...activeQuiz,
          score: nextScore,
          selectedIndex: optionIndex,
          missedSubjects: nextMissed,
          feedbackText: feedback,
          completed: true,
        });

        setBubbleActions([
          {
            id: generateId('act'),
            label: `Log 10m ${revisionSubject} Revision`,
            variant: 'primary',
            type: 'open_log_modal',
            prefill: {
              subject: revisionSubject,
              minutes: 10,
              date: todayStr,
              topic:
                activeQuiz.mode === 'daily'
                  ? `Daily Memory Challenge Revision (${nextScore}/${total})`
                  : `${revisionSubject} Recall Quiz (${nextScore}/${total})`,
              confidence: suggestedConfidence,
            },
          },
        ]);

        say(finalMessage, {
          moodAfter: nextScore >= total - 1 ? 'excited' : 'strict',
        });
        return;
      }

      const expectedIndex = activeQuiz.currentIndex;
      const nextQuestion = activeQuiz.questions[expectedIndex + 1];
      const totalQuestions = activeQuiz.questions.length;

      setActiveQuiz({
        ...activeQuiz,
        score: nextScore,
        selectedIndex: optionIndex,
        missedSubjects: nextMissed,
        feedbackText: feedback,
      });

      say(feedback, { moodAfter: isCorrect ? 'excited' : 'strict' });

      window.setTimeout(() => {
        setActiveQuiz((current) => {
          if (!current || current.completed || current.currentIndex !== expectedIndex) {
            return current;
          }
          return {
            ...current,
            currentIndex: expectedIndex + 1,
            selectedIndex: null,
            feedbackText: null,
          };
        });
        if (nextQuestion) {
          speakCurrentQuestion(nextQuestion, expectedIndex + 2, totalQuestions);
        }
      }, 1600);
    },
    [activeQuiz, dailyChallengeState, todayStr, metrics.weakestSubject, say, speakCurrentQuestion],
  );

  // Speak live status + smart glide to Smart Alerts or Weakest Subject
  const speakLiveStatus = useCallback(
    (activateAudio = true) => {
      if (activateAudio) setVoiceActivated(true);
      setIsSleeping(false);
      setIsBubbleOpen(true);
      setActiveQuiz(null);
      setParsedLogCard(null);

      const statusMsg = buildStatusReply(botContext);
      const hasAlerts = activeAlertCount > 0;
      setAnchor((prev) =>
        prev === 'custom' ? 'custom' : hasAlerts ? 'smart-alerts' : 'weakest-subject',
      );
      setBubbleActions(statusMsg.actions ?? []);
      say(statusMsg.text, {
        moodAfter: metrics.isGoalAchieved ? 'excited' : 'strict',
        forceSpeak: activateAudio,
      });
    },
    [botContext, activeAlertCount, metrics.isGoalAchieved, say],
  );

  // Reactive Recent-Session Quizzer: fires whenever the user saves a NEW study session
  useEffect(() => {
    if (!lastLoggedSession || lastLoggedSession.id === lastHandledSessionIdRef.current) return;
    lastHandledSessionIdRef.current = lastLoggedSession.id;

    setIsSleeping(false);
    setIsBubbleOpen(true);
    setActiveQuiz(null);
    setParsedLogCard(null);
    setAnchor((prev) => (prev === 'custom' ? 'custom' : 'dock'));

    const topicPhrase = lastLoggedSession.topic ? ` on ${lastLoggedSession.topic}` : '';
    const prompt = `Nice work logging ${formatDuration(lastLoggedSession.minutes)} of ${lastLoggedSession.subject}${topicPhrase}! Before it fades, ready for a fast 3-question recall quiz on ${lastLoggedSession.subject}?`;

    setBubbleActions([
      {
        id: generateId('act'),
        label: `Quiz on ${lastLoggedSession.subject}`,
        variant: 'primary',
        type: 'start_quiz',
        subject: lastLoggedSession.subject,
      },
      {
        id: generateId('act'),
        label: 'My Status',
        variant: 'secondary',
        type: 'send_prompt',
        promptText: 'My Status',
      },
    ]);

    say(prompt, { moodAfter: 'excited' });
  }, [lastLoggedSession, say]);

  // Process any spoken or typed user command
  const processUserUtterance = useCallback(
    (rawText: string, fromVoice: boolean) => {
      const trimmed = rawText.trim();
      if (!trimmed) return;

      setVoiceActivated(true);
      setStatusNotice(null);

      // 1. If a quiz is actively awaiting an answer, check for spoken "Option A/B/C/D"
      if (activeQuiz && !activeQuiz.completed && activeQuiz.selectedIndex === null) {
        const currentQ = activeQuiz.questions[activeQuiz.currentIndex];
        const choice = parseSpokenQuizChoice(trimmed, currentQ.options);
        if (choice !== null) {
          handleSelectQuizOption(choice);
          return;
        }
      }

      const lower = trimmed.toLowerCase();

      // 2. Daily Memory Challenge command
      if (/\b(daily\s+challenge|memory\s+challenge|daily\s+quiz)\b/i.test(lower)) {
        startDailyChallenge(true);
        return;
      }

      // 3. Direct natural-language log intent (or triggered via "Log by Voice")
      const looksLikeLog =
        voiceModeHint === 'log' ||
        /\b(log|record|studied|revised|practiced|practised|did|finished)\b/i.test(lower) ||
        /\b\d+(?:\.\d+)?\s*(?:mins?|minutes?|m|hrs?|hours?|h)\b/i.test(lower);

      if (looksLikeLog && !/^log\s+a?\s*session$/i.test(trimmed)) {
        setVoiceModeHint('general');
        const parsed = parseNaturalStudyLog(trimmed, existingSubjects, todayStr);
        if (parsed.subject && parsed.minutes) {
          setActiveQuiz(null);
          setParsedLogCard(parsed);
          setBubbleActions([]);

          const topicPart = parsed.topic ? ` ${parsed.topic}` : '';
          const spokenConfirm = `Got it—${formatDuration(parsed.minutes)} of ${parsed.subject}${topicPart}, confidence ${parsed.confidence}. Check the form and hit save!`;
          say(spokenConfirm, { moodAfter: 'excited', forceSpeak: true });

          // For voice-logged sessions, open the pre-filled Add Session modal immediately for student approval
          if (fromVoice) {
            onOpenLogModal({
              subject: parsed.subject,
              topic: parsed.topic,
              minutes: parsed.minutes,
              date: parsed.date,
              confidence: parsed.confidence,
            });
          }
          return;
        }
      }

      setVoiceModeHint('general');

      // 4. Route through existing SprintBot natural-language engine
      const { messages, startedQuiz } = handleUserChatInput(trimmed, botContext);
      if (startedQuiz) {
        startQuickQuiz(startedQuiz.subject, true);
        return;
      }

      const primaryReply = messages[0];
      if (!primaryReply) return;

      setActiveQuiz(null);
      setParsedLogCard(primaryReply.parsedLog ?? null);
      setBubbleActions(primaryReply.actions ?? []);
      say(primaryReply.text, {
        moodAfter: /\b(motivat|tired|procrastinat)\b/i.test(lower) ? 'strict' : 'idle',
        forceSpeak: true,
      });
    },
    [
      activeQuiz,
      handleSelectQuizOption,
      startDailyChallenge,
      voiceModeHint,
      existingSubjects,
      todayStr,
      say,
      onOpenLogModal,
      botContext,
      startQuickQuiz,
    ],
  );

  // Start / Stop Web Speech Recognition Mic
  const handleMicToggle = useCallback(
    (mode: 'general' | 'log' = 'general') => {
      setVoiceActivated(true);
      setIsSleeping(false);
      setIsBubbleOpen(true);

      if (isListening) {
        listenerRef.current?.stop();
        setIsListening(false);
        setMood('idle');
        return;
      }

      if (!recognitionSupported) {
        setStatusNotice(
          'Voice input isn’t supported in this browser—type below (e.g., "Log Maths Algebra 45 mins today confidence 3").',
        );
        textInputRef.current?.focus();
        return;
      }

      setVoiceModeHint(mode);
      setStatusNotice(
        mode === 'log'
          ? 'Listening… say something like "Log Maths Algebra 45 minutes today confidence 3"'
          : activeQuiz && !activeQuiz.completed
            ? 'Listening… say "Option A", "B", "C", or "D"'
            : 'Listening… ask for status, "Quiz me", or log a study session',
      );
      setIsListening(true);
      setMood('listening');

      const handle = createVoiceListener({
        onTranscript: (transcript) => {
          setIsListening(false);
          setStatusNotice(`Heard: "${transcript}"`);
          processUserUtterance(transcript, true);
        },
        onError: (friendlyError) => {
          setIsListening(false);
          setMood('idle');
          setStatusNotice(friendlyError);
        },
        onEnd: () => {
          setIsListening(false);
          setMood((m) => (m === 'listening' ? 'idle' : m));
        },
      });

      listenerRef.current = handle;
      handle?.start();
    },
    [isListening, recognitionSupported, activeQuiz, processUserUtterance],
  );

  // Tapping the glowing SprintBuddy avatar
  const handleMascotTap = useCallback(() => {
    if (isSleeping) {
      setIsSleeping(false);
      setIsBubbleOpen(true);
      setMood('idle');
      return;
    }

    if (!voiceActivated) {
      setVoiceActivated(true);
      setIsBubbleOpen(true);
      const welcome = buildWelcomeMessage(botContext);
      setAnchor((prev) =>
        prev === 'custom' ? 'custom' : activeAlertCount > 0 ? 'smart-alerts' : 'dock',
      );
      setBubbleActions(welcome.actions ?? []);
      say(welcome.text, {
        moodAfter: activeAlertCount > 0 ? 'strict' : 'excited',
        forceSpeak: true,
      });
      return;
    }

    setIsBubbleOpen((prev) => !prev);
  }, [isSleeping, voiceActivated, botContext, activeAlertCount, say]);

  // Pointer drag handlers with drag-vs-tap threshold and safe viewport clamping
  const mascotPos = useMemo(
    () => computeAnchorPosition(anchor, customPos, viewport.width, viewport.height, isSleeping),
    [anchor, customPos, viewport.width, viewport.height, isSleeping],
  );

  function handlePointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: mascotPos.x,
      originY: mascotPos.y,
      moved: false,
    };
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;

    if (!drag.moved && Math.hypot(dx, dy) > 6) {
      drag.moved = true;
      setIsDragging(true);
      setAnchor('custom');
    }

    if (drag.moved) {
      const isMobile = viewport.width < 768;
      const size = isSleeping ? 48 : isMobile ? MASCOT_MOBILE_SIZE : MASCOT_DESKTOP_SIZE;
      const minBottom = isMobile ? 76 : 16;
      setCustomPos({
        x: clamp(drag.originX + dx, 12, viewport.width - size - 12),
        y: clamp(drag.originY + dy, 12, viewport.height - size - minBottom),
      });
    }
  }

  function handlePointerUp(e: ReactPointerEvent<HTMLButtonElement>) {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const wasDrag = drag.moved;
    dragStateRef.current = null;
    setIsDragging(false);
    if (!wasDrag) {
      handleMascotTap();
    }
  }

  function handleActionClick(action: BotActionButton) {
    if (action.type === 'open_log_modal') {
      onOpenLogModal(action.prefill);
      return;
    }
    if (action.type === 'start_quiz') {
      startQuickQuiz(action.subject, true);
      return;
    }
    if (action.type === 'send_prompt' && action.promptText) {
      if (action.promptText.toLowerCase() === 'my status') {
        speakLiveStatus(true);
      } else {
        processUserUtterance(action.promptText, false);
      }
    }
  }

  function handleTextSubmit(e: FormEvent) {
    e.preventDefault();
    if (!textInput.trim()) return;
    const text = textInput;
    setTextInput('');
    processUserUtterance(text, false);
  }

  const isMobile = viewport.width < 768;
  const mascotSize = isSleeping ? 48 : isMobile ? MASCOT_MOBILE_SIZE : MASCOT_DESKTOP_SIZE;

  // Auto-position the floating speech bubble left or right (and safely within viewport bounds)
  const bubbleStyle = useMemo(() => {
    if (isMobile) {
      return {
        left: 16,
        right: 16,
        bottom: 146,
      } as const;
    }

    const placeLeft = mascotPos.x > viewport.width * 0.45;
    const rawLeft = placeLeft
      ? mascotPos.x - BUBBLE_DESKTOP_WIDTH - 14
      : mascotPos.x + mascotSize + 14;
    const clampedLeft = clamp(rawLeft, 16, viewport.width - BUBBLE_DESKTOP_WIDTH - 16);

    const preferBelow = mascotPos.y < 240;
    if (preferBelow) {
      const clampedTop = clamp(mascotPos.y, 76, viewport.height - 320);
      return {
        left: clampedLeft,
        top: clampedTop,
        width: BUBBLE_DESKTOP_WIDTH,
      } as const;
    }

    const bottomOffset = clamp(viewport.height - (mascotPos.y + mascotSize), 24, viewport.height - 320);
    return {
      left: clampedLeft,
      bottom: bottomOffset,
      width: BUBBLE_DESKTOP_WIDTH,
    } as const;
  }, [isMobile, mascotPos.x, mascotPos.y, mascotSize, viewport.width, viewport.height]);

  const defaultCaption = useMemo(() => {
    if (!voiceActivated) {
      return isDailyChallengeReady
        ? 'Tap me to activate voice! Your 3-question Daily Memory Challenge is ready.'
        : 'Tap me to activate voice! I’ll read your live study status, quiz you, or log sessions by voice.';
    }
    return buildWelcomeMessage(botContext).text;
  }, [voiceActivated, isDailyChallengeReady, botContext]);

  const displayedCaption = caption || defaultCaption;
  const currentQuizQuestion =
    activeQuiz && !activeQuiz.completed ? activeQuiz.questions[activeQuiz.currentIndex] : null;

  return (
    <>
      {/* Auto-positioned Compact Floating Speech Bubble */}
      {!isSleeping && isBubbleOpen && (
        <aside
          role="dialog"
          aria-label="SprintBuddy Voice Study Coach"
          style={bubbleStyle}
          className="fixed z-40 bg-white/95 backdrop-blur-md border border-sky-200/90 rounded-2xl shadow-xl shadow-slate-900/10 flex flex-col max-h-[70vh] md:max-h-[76vh] overflow-hidden transition-all duration-500 ease-in-out"
        >
          {/* Bubble Header */}
          <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-gradient-to-r from-sky-50/90 via-white to-indigo-50/60 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-bold text-slate-900 truncate">SprintBuddy</span>
              {dailyChallengeState.challengeStreak > 0 && (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-mono tabular-nums font-semibold text-amber-700 shrink-0">
                  <Flame className="h-3 w-3 text-amber-500" />
                  {dailyChallengeState.challengeStreak}d
                </span>
              )}
              {isDailyChallengeReady && !activeQuiz && (
                <span className="text-[11px] font-semibold text-sky-700 truncate">
                  · Daily Challenge Ready
                </span>
              )}
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              {anchor !== 'dock' && (
                <button
                  type="button"
                  onClick={() => {
                    setAnchor('dock');
                    setCustomPos(null);
                  }}
                  aria-label="Return SprintBuddy to dock"
                  title="Return to dock"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <Home className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute SprintBuddy voice' : 'Mute SprintBuddy voice'}
                title={isMuted ? 'Unmute voice' : 'Mute voice'}
                className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  isMuted
                    ? 'text-rose-600 bg-rose-50 hover:bg-rose-100'
                    : 'text-slate-600 hover:text-indigo-700 hover:bg-slate-100'
                }`}
              >
                {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  listenerRef.current?.stop();
                  setIsListening(false);
                  setIsSpeaking(false);
                  setIsSleeping(true);
                  setMood('sleeping');
                }}
                aria-label="Sleep and minimize SprintBuddy"
                title="Sleep / Minimize"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <Moon className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsBubbleOpen(false)}
                aria-label="Collapse speech bubble"
                title="Hide bubble"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Body: Live Captions + Quiz / Refined Log Card */}
          <div className="px-4 py-3 space-y-3 overflow-y-auto">
            {/* Live Caption */}
            <p className="text-sm text-slate-800 leading-relaxed">{displayedCaption}</p>

            {/* Voice Status Notice (Listening / Transcript / Mic fallback) */}
            {statusNotice && (
              <p className="text-xs text-sky-800 bg-sky-50 border border-sky-100 rounded-xl px-3 py-2 leading-snug">
                {statusNotice}
              </p>
            )}

            {/* Interactive Quiz / Daily Memory Challenge Card */}
            {currentQuizQuestion && activeQuiz && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono tabular-nums font-semibold text-indigo-700">
                    {activeQuiz.mode === 'daily' ? 'Daily Challenge' : activeQuiz.subjectLabel} · Q
                    {activeQuiz.currentIndex + 1}/{activeQuiz.questions.length}
                  </span>
                  <span className="text-slate-500 truncate">
                    {currentQuizQuestion.subject}
                  </span>
                </div>

                <p className="text-xs sm:text-sm font-semibold text-slate-900 leading-snug">
                  {currentQuizQuestion.prompt}
                </p>

                <div className="space-y-1.5">
                  {currentQuizQuestion.options.map((opt, idx) => {
                    const answered = activeQuiz.selectedIndex !== null;
                    const isSelected = activeQuiz.selectedIndex === idx;
                    const isCorrect = idx === currentQuizQuestion.correctIndex;

                    let optionStyle =
                      'bg-white border-slate-200 text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/40';
                    if (answered) {
                      if (isCorrect) {
                        optionStyle = 'bg-emerald-50 border-emerald-300 text-emerald-900';
                      } else if (isSelected && !isCorrect) {
                        optionStyle = 'bg-rose-50 border-rose-300 text-rose-900';
                      } else {
                        optionStyle = 'bg-white border-slate-100 text-slate-400';
                      }
                    }

                    return (
                      <button
                        key={OPTION_LETTERS[idx]}
                        type="button"
                        disabled={answered}
                        onClick={() => handleSelectQuizOption(idx)}
                        className={`w-full min-h-[42px] px-3 py-2 text-left text-xs border rounded-xl transition-colors flex items-start gap-2 ${optionStyle} ${
                          answered ? 'cursor-default' : 'cursor-pointer'
                        }`}
                      >
                        <span className="font-mono font-bold shrink-0">
                          {OPTION_LETTERS[idx]}.
                        </span>
                        <span className="leading-snug">{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Refined Natural-Language Study Log Approval Card */}
            {parsedLogCard && parsedLogCard.subject && parsedLogCard.minutes && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                    <ClipboardCheck className="h-3.5 w-3.5 text-indigo-600" />
                    Refined Study Log
                  </span>
                  <span className="text-[11px] text-slate-500">Approve in form</span>
                </div>

                <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                  <div>
                    <dt className="text-slate-400">Subject</dt>
                    <dd className="font-semibold text-slate-900 flex items-center gap-1.5">
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          getSubjectColor(parsedLogCard.subject).swatchClass
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{parsedLogCard.subject}</span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Duration</dt>
                    <dd className="font-mono tabular-nums font-semibold text-slate-900">
                      {formatDuration(parsedLogCard.minutes)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Date</dt>
                    <dd className="font-mono tabular-nums text-slate-700">
                      {formatDisplayDate(parsedLogCard.date, todayStr)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Confidence</dt>
                    <dd className="font-mono tabular-nums text-slate-700">
                      {parsedLogCard.confidence}/5 ·{' '}
                      {CONFIDENCE_LEVELS.find((c) => c.level === parsedLogCard.confidence)?.label}
                    </dd>
                  </div>
                  {parsedLogCard.topic && (
                    <div className="col-span-2">
                      <dt className="text-slate-400">Topic</dt>
                      <dd className="text-slate-800 font-medium break-words">
                        {parsedLogCard.topic}
                      </dd>
                    </div>
                  )}
                </dl>

                <button
                  type="button"
                  onClick={() =>
                    onOpenLogModal({
                      subject: parsedLogCard.subject,
                      topic: parsedLogCard.topic,
                      minutes: parsedLogCard.minutes,
                      date: parsedLogCard.date,
                      confidence: parsedLogCard.confidence,
                    })
                  }
                  className="w-full min-h-[42px] px-3 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Review & Approve in Log Form
                </button>
              </div>
            )}

            {/* Contextual Action Buttons (Quiz on Recent Subject, Log 10m Revision, etc.) */}
            {bubbleActions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {bubbleActions.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => handleActionClick(act)}
                    className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                      act.variant === 'primary'
                        ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {act.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick Controls + Compact Voice/Text Input Bar */}
          <div className="px-3.5 py-2.5 border-t border-slate-100 bg-white space-y-2 shrink-0">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="SprintBuddy quick actions">
              <button
                type="button"
                onClick={() => speakLiveStatus(true)}
                className="min-h-[36px] px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5 text-indigo-600" />
                Speak
              </button>
              <button
                type="button"
                onClick={() => startDailyChallenge(true)}
                className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer ${
                  isDailyChallengeReady
                    ? 'bg-sky-600 text-white hover:bg-sky-700'
                    : 'bg-sky-50 text-sky-800 hover:bg-sky-100'
                }`}
              >
                <Brain className="h-3.5 w-3.5" />
                Daily Challenge
              </button>
              <button
                type="button"
                onClick={() => startQuickQuiz(undefined, true)}
                className="min-h-[36px] px-2.5 py-1 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Quick Quiz
              </button>
              <button
                type="button"
                onClick={() => handleMicToggle('log')}
                className="min-h-[36px] px-2.5 py-1 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer"
              >
                <Mic className="h-3.5 w-3.5" />
                Log by Voice
              </button>
              <button
                type="button"
                onClick={() => {
                  setVoiceActivated(true);
                  const mot = buildMotivationReply(botContext);
                  setActiveQuiz(null);
                  setParsedLogCard(null);
                  setBubbleActions(mot.actions ?? []);
                  say(mot.text, { moodAfter: 'strict', forceSpeak: true });
                }}
                className="min-h-[36px] px-2.5 py-1 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Motivate
              </button>
            </div>

            {/* Mic + Fallback Text Input */}
            <form onSubmit={handleTextSubmit} className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleMicToggle('general')}
                aria-label={isListening ? 'Stop listening' : 'Speak to SprintBuddy'}
                title={recognitionSupported ? 'Speak to SprintBuddy' : 'Voice input fallback'}
                className={`min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl transition-colors shrink-0 cursor-pointer ${
                  isListening
                    ? 'bg-teal-600 text-white hover:bg-teal-700'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>

              <label htmlFor="sprintbuddy-input" className="sr-only">
                Speak or type a message to SprintBuddy
              </label>
              <input
                ref={textInputRef}
                id="sprintbuddy-input"
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Type log, 'Quiz me', or 'Option A'..."
                className="flex-1 min-w-0 min-h-[42px] px-3 py-1.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />

              <button
                type="submit"
                disabled={!textInput.trim()}
                aria-label="Send to SprintBuddy"
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors shrink-0 cursor-pointer"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </aside>
      )}

      {/* Compact tap-to-activate callout when bubble is collapsed (great on 375px mobile) */}
      {!isSleeping && !isBubbleOpen && (!voiceActivated || isDailyChallengeReady) && (
        <button
          type="button"
          onClick={handleMascotTap}
          style={{
            right: Math.max(16, viewport.width - mascotPos.x + 8),
            top: clamp(mascotPos.y + 10, 16, viewport.height - 124),
          }}
          className="fixed z-40 max-w-[205px] px-3 py-2 bg-white/95 backdrop-blur-md border border-sky-200 rounded-xl shadow-md text-left text-xs font-medium text-slate-800 hover:border-sky-300 transition-all cursor-pointer"
        >
          {!voiceActivated ? 'Tap me to activate voice!' : 'Daily Challenge Ready'}
        </button>
      )}

      {/* Draggable, Smoothly Gliding Floating Mascot Button */}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        aria-label={
          isSleeping
            ? 'Wake up SprintBuddy study mascot'
            : !voiceActivated
              ? 'Tap SprintBuddy to activate voice study coach'
              : isBubbleOpen
                ? 'Hide SprintBuddy speech bubble (drag to move)'
                : 'Open SprintBuddy speech bubble (drag to move)'
        }
        style={{
          left: mascotPos.x,
          top: mascotPos.y,
          width: mascotSize,
          height: mascotSize,
          touchAction: 'none',
        }}
        className={`fixed z-40 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 ${
          isDragging ? 'transition-none' : 'transition-all duration-700 ease-in-out'
        }`}
      >
        <SprintBuddyAvatar
          mood={isSleeping ? 'sleeping' : isSpeaking ? 'speaking' : isListening ? 'listening' : mood}
          size={mascotSize}
        />

        {/* Subtle numeric alert or Daily Challenge Ready badge */}
        {!isSleeping && isDailyChallengeReady && !isBubbleOpen && (
          <span
            aria-hidden="true"
            className="absolute -top-2.5 right-0 px-2 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-semibold whitespace-nowrap shadow-md ring-2 ring-white"
          >
            Daily Challenge
          </span>
        )}

        {!isSleeping && activeAlertCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -bottom-0.5 -right-0.5 min-w-[20px] h-5 px-1 rounded-full bg-rose-600 text-white text-[11px] font-mono font-bold tabular-nums flex items-center justify-center ring-2 ring-white"
          >
            {activeAlertCount}
          </span>
        )}
      </button>
    </>
  );
}
