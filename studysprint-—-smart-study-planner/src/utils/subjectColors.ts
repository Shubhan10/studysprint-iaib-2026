export interface SubjectColorStyle {
  hex: string;
  swatchClass: string;
  textClass: string;
  subtleBgClass: string;
}

const KNOWN_SUBJECT_COLORS: Record<string, SubjectColorStyle> = {
  maths: {
    hex: '#4F46E5', // Indigo 600
    swatchClass: 'bg-indigo-600',
    textClass: 'text-indigo-700',
    subtleBgClass: 'bg-indigo-50',
  },
  mathematics: {
    hex: '#4F46E5',
    swatchClass: 'bg-indigo-600',
    textClass: 'text-indigo-700',
    subtleBgClass: 'bg-indigo-50',
  },
  science: {
    hex: '#0D9488', // Teal 600
    swatchClass: 'bg-teal-600',
    textClass: 'text-teal-700',
    subtleBgClass: 'bg-teal-50',
  },
  english: {
    hex: '#2563EB', // Blue 600
    swatchClass: 'bg-blue-600',
    textClass: 'text-blue-700',
    subtleBgClass: 'bg-blue-50',
  },
  history: {
    hex: '#D97706', // Amber 600
    swatchClass: 'bg-amber-600',
    textClass: 'text-amber-700',
    subtleBgClass: 'bg-amber-50',
  },
  'computer science': {
    hex: '#7C3AED', // Violet 600
    swatchClass: 'bg-violet-600',
    textClass: 'text-violet-700',
    subtleBgClass: 'bg-violet-50',
  },
  physics: {
    hex: '#0284C7', // Sky 600
    swatchClass: 'bg-sky-600',
    textClass: 'text-sky-700',
    subtleBgClass: 'bg-sky-50',
  },
  biology: {
    hex: '#16A34A', // Green 600
    swatchClass: 'bg-emerald-600',
    textClass: 'text-emerald-700',
    subtleBgClass: 'bg-emerald-50',
  },
  chemistry: {
    hex: '#DB2777', // Pink 600
    swatchClass: 'bg-pink-600',
    textClass: 'text-pink-700',
    subtleBgClass: 'bg-pink-50',
  },
  economics: {
    hex: '#EA580C', // Orange 600
    swatchClass: 'bg-orange-600',
    textClass: 'text-orange-700',
    subtleBgClass: 'bg-orange-50',
  },
};

const FALLBACK_PALETTE: SubjectColorStyle[] = [
  { hex: '#4F46E5', swatchClass: 'bg-indigo-600', textClass: 'text-indigo-700', subtleBgClass: 'bg-indigo-50' },
  { hex: '#0D9488', swatchClass: 'bg-teal-600', textClass: 'text-teal-700', subtleBgClass: 'bg-teal-50' },
  { hex: '#2563EB', swatchClass: 'bg-blue-600', textClass: 'text-blue-700', subtleBgClass: 'bg-blue-50' },
  { hex: '#D97706', swatchClass: 'bg-amber-600', textClass: 'text-amber-700', subtleBgClass: 'bg-amber-50' },
  { hex: '#7C3AED', swatchClass: 'bg-violet-600', textClass: 'text-violet-700', subtleBgClass: 'bg-violet-50' },
  { hex: '#E11D48', swatchClass: 'bg-rose-600', textClass: 'text-rose-700', subtleBgClass: 'bg-rose-50' },
  { hex: '#0891B2', swatchClass: 'bg-cyan-600', textClass: 'text-cyan-700', subtleBgClass: 'bg-cyan-50' },
];

/**
 * Returns a consistent, accessible color mapping for any subject name.
 */
export function getSubjectColor(subject: string): SubjectColorStyle {
  const normalized = subject.trim().toLowerCase();
  if (KNOWN_SUBJECT_COLORS[normalized]) {
    return KNOWN_SUBJECT_COLORS[normalized];
  }

  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_PALETTE[hash % FALLBACK_PALETTE.length];
}
