/**
 * 100% Client-Side Browser Web Speech Engine (Zero API Keys / Zero Backend)
 * Wraps window.speechSynthesis for natural voice output and SpeechRecognition /
 * webkitSpeechRecognition for optional hands-free voice input.
 */

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionConstructor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function isSpeechRecognitionSupported(): boolean {
  return getRecognitionConstructor() !== null;
}

const PREFERRED_VOICE_PATTERNS = [
  /google us english/i,
  /samantha/i,
  /microsoft aria/i,
  /microsoft jenny/i,
  /microsoft zira/i,
  /karen/i,
  /daniel/i,
  /alex/i,
  /natural/i,
];

function selectBestEnglishVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const pool = englishVoices.length > 0 ? englishVoices : voices;

  for (const pattern of PREFERRED_VOICE_PATTERNS) {
    const match = pool.find((v) => pattern.test(v.name));
    if (match) return match;
  }

  return pool.find((v) => v.lang.toLowerCase() === 'en-us') ?? pool[0] ?? null;
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech errors gracefully
  }
}

export interface SpeakCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

/**
 * Speaks a concise message aloud using the best available natural English voice.
 */
export function speakText(text: string, callbacks?: SpeakCallbacks): boolean {
  if (!isSpeechSynthesisSupported()) return false;
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return false;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = 'en-US';
    utterance.rate = 1.02;
    utterance.pitch = 1.05;
    utterance.volume = 1;

    const voice = selectBestEnglishVoice();
    if (voice) {
      utterance.voice = voice;
    }

    utterance.onstart = () => callbacks?.onStart?.();
    utterance.onend = () => callbacks?.onEnd?.();
    utterance.onerror = () => callbacks?.onError?.();

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    callbacks?.onError?.();
    return false;
  }
}

export interface VoiceListenerHandle {
  start: () => void;
  stop: () => void;
}

export interface VoiceListenerCallbacks {
  onTranscript: (transcript: string) => void;
  onError: (friendlyError: string) => void;
  onEnd: () => void;
}

/**
 * Starts a single-utterance SpeechRecognition listener with graceful error reporting.
 */
export function createVoiceListener(callbacks: VoiceListenerCallbacks): VoiceListenerHandle | null {
  const Ctor = getRecognitionConstructor();
  if (!Ctor) return null;

  let recognition: SpeechRecognitionLike | null = null;

  return {
    start() {
      try {
        stopSpeaking();
        recognition = new Ctor();
        recognition.lang = 'en-US';
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        recognition.onresult = (event) => {
          const transcript = event.results?.[0]?.[0]?.transcript?.trim() ?? '';
          if (transcript) {
            callbacks.onTranscript(transcript);
          }
        };

        recognition.onerror = (event) => {
          const code = event.error;
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            callbacks.onError('Mic permission was blocked. You can type below or tap an option instead.');
          } else if (code === 'no-speech') {
            callbacks.onError('Didn’t catch that—tap the mic to try again or type below.');
          } else if (code === 'aborted') {
            // Normal user stop
          } else {
            callbacks.onError('Voice input hit a snag. Feel free to type or tap buttons below.');
          }
        };

        recognition.onend = () => {
          callbacks.onEnd();
        };

        recognition.start();
      } catch {
        callbacks.onError('Could not start microphone in this browser. Use the text box below instead.');
        callbacks.onEnd();
      }
    },
    stop() {
      try {
        recognition?.stop();
      } catch {
        // Ignore stop errors
      }
    },
  };
}

/**
 * Parses a spoken quiz answer like "Option A", "B", "the third one", or matching option text.
 */
export function parseSpokenQuizChoice(
  transcript: string,
  options: [string, string, string, string],
): number | null {
  const lower = transcript.trim().toLowerCase();
  if (!lower) return null;

  if (/^(?:option\s+)?a\b|\banswer\s+a\b|\bfirst(?:\s+one)?\b|^1$/i.test(lower)) return 0;
  if (/^(?:option\s+)?b\b|\banswer\s+b\b|\bsecond(?:\s+one)?\b|^2$/i.test(lower)) return 1;
  if (/^(?:option\s+)?c\b|\banswer\s+c\b|\bthird(?:\s+one)?\b|^3$/i.test(lower)) return 2;
  if (/^(?:option\s+)?d\b|\banswer\s+d\b|\bfourth(?:\s+one)?\b|^4$/i.test(lower)) return 3;

  // Check if spoken phrase closely matches one of the 4 option texts
  const words = lower.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  if (words.length === 0) return null;

  let bestIndex = -1;
  let bestOverlap = 0;
  options.forEach((opt, idx) => {
    const optLower = opt.toLowerCase();
    const overlap = words.reduce((acc, w) => (optLower.includes(w) ? acc + 1 : acc), 0);
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      bestIndex = idx;
    }
  });

  return bestOverlap >= 2 ? bestIndex : null;
}
