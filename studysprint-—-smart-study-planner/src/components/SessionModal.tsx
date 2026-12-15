import { AlertCircle, X } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  COMMON_SUBJECTS,
  CONFIDENCE_LEVELS,
  ConfidenceLevel,
  SessionFormPrefill,
  StudySession,
} from '../types';
import { normalizeSubjectName } from '../utils/analytics';
import {
  SessionValidationErrors,
  ValidatedSessionPayload,
  validateSessionInput,
} from '../utils/validation';

const CUSTOM_SUBJECT_VALUE = '__custom__';

interface SessionModalProps {
  isOpen: boolean;
  editingSession: StudySession | null;
  prefill: SessionFormPrefill | null;
  existingSubjects: string[];
  todayStr: string;
  onClose: () => void;
  onSave: (payload: ValidatedSessionPayload, editingId?: string) => void;
}

export function SessionModal({
  isOpen,
  editingSession,
  prefill,
  existingSubjects,
  todayStr,
  onClose,
  onSave,
}: SessionModalProps) {
  const subjectOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of COMMON_SUBJECTS) {
      map.set(s.toLowerCase(), s);
    }
    for (const s of existingSubjects) {
      const trimmed = s.trim();
      if (trimmed && !map.has(trimmed.toLowerCase())) {
        map.set(trimmed.toLowerCase(), trimmed);
      }
    }
    return Array.from(map.values());
  }, [existingSubjects]);

  const [date, setDate] = useState(todayStr);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [customSubject, setCustomSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [minutes, setMinutes] = useState('');
  const [confidence, setConfidence] = useState<ConfidenceLevel | null>(null);
  const [errors, setErrors] = useState<SessionValidationErrors>({});

  useEffect(() => {
    if (!isOpen) return;

    const initialDate = editingSession?.date ?? prefill?.date ?? todayStr;
    const rawSubject = editingSession?.subject ?? prefill?.subject ?? '';
    const matchedOption = subjectOptions.find(
      (opt) => opt.toLowerCase() === rawSubject.trim().toLowerCase(),
    );

    setDate(initialDate);
    if (!rawSubject.trim()) {
      setSelectedSubject('');
      setCustomSubject('');
    } else if (matchedOption) {
      setSelectedSubject(matchedOption);
      setCustomSubject('');
    } else {
      setSelectedSubject(CUSTOM_SUBJECT_VALUE);
      setCustomSubject(rawSubject.trim());
    }

    setTopic(editingSession?.topic ?? prefill?.topic ?? '');
    setMinutes(
      editingSession
        ? String(editingSession.minutes)
        : prefill?.minutes
          ? String(prefill.minutes)
          : '',
    );
    setConfidence(
      editingSession ? editingSession.confidence : (prefill?.confidence ?? null),
    );
    setErrors({});
  }, [isOpen, editingSession, prefill, todayStr, subjectOptions]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isCustom = selectedSubject === CUSTOM_SUBJECT_VALUE;
  const resolvedSubject = isCustom ? customSubject : selectedSubject;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const validation = validateSessionInput(
      {
        date,
        subject: resolvedSubject,
        topic,
        minutes,
        confidence,
      },
      todayStr,
    );

    if (!validation.valid || !validation.payload) {
      setErrors(validation.errors);
      return;
    }

    // Case-insensitive subject normalization against existing subjects & presets
    const canonicalSubject = normalizeSubjectName(validation.payload.subject, existingSubjects);
    onSave(
      {
        ...validation.payload,
        subject: canonicalSubject,
      },
      editingSession?.id,
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100 shrink-0">
          <div>
            <h2 id="session-modal-title" className="text-lg font-bold text-slate-900">
              {editingSession ? 'Edit Study Session' : 'Log Study Session'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {editingSession
                ? 'Update details below—dashboard metrics recalculate immediately.'
                : 'Record your study block to update goals, charts, and alerts.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Form */}
        <form onSubmit={handleSubmit} noValidate className="overflow-y-auto px-5 sm:px-6 py-5 space-y-4">
          {/* Date */}
          <div>
            <label htmlFor="session-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Date <span className="text-rose-500">*</span>
            </label>
            <input
              id="session-date"
              type="date"
              value={date}
              max={todayStr}
              onChange={(e) => {
                setDate(e.target.value);
                if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
              }}
              aria-invalid={Boolean(errors.date)}
              className={`w-full min-h-[44px] px-3.5 py-2 text-sm font-mono bg-white border rounded-xl focus:outline-none focus:ring-2 ${
                errors.date
                  ? 'border-rose-400 focus:ring-rose-500'
                  : 'border-slate-300 focus:ring-indigo-500 focus:border-indigo-500'
              }`}
            />
            {errors.date && (
              <p role="alert" className="mt-1.5 text-xs text-rose-600 flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {errors.date}
              </p>
            )}
          </div>

          {/* Subject */}
          <div>
            <label htmlFor="session-subject" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Subject <span className="text-rose-500">*</span>
            </label>
            <select
              id="session-subject"
              value={selectedSubject}
              onChange={(e) => {
                setSelectedSubject(e.target.value);
                if (errors.subject) setErrors((prev) => ({ ...prev, subject: undefined }));
              }}
              aria-invalid={Boolean(errors.subject)}
              className={`w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border rounded-xl focus:outline-none focus:ring-2 ${
                errors.subject
                  ? 'border-rose-400 focus:ring-rose-500'
                  : 'border-slate-300 focus:ring-indigo-500 focus:border-indigo-500'
              }`}
            >
              <option value="">Select a subject...</option>
              {subjectOptions.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
              <option value={CUSTOM_SUBJECT_VALUE}>Custom subject...</option>
            </select>

            {isCustom && (
              <input
                type="text"
                value={customSubject}
                onChange={(e) => {
                  setCustomSubject(e.target.value);
                  if (errors.subject) setErrors((prev) => ({ ...prev, subject: undefined }));
                }}
                placeholder="Enter custom subject (e.g., Psychology)"
                aria-label="Custom subject name"
                autoFocus
                className={`mt-2 w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border rounded-xl focus:outline-none focus:ring-2 ${
                  errors.subject
                    ? 'border-rose-400 focus:ring-rose-500'
                    : 'border-slate-300 focus:ring-indigo-500 focus:border-indigo-500'
                }`}
              />
            )}

            {errors.subject && (
              <p role="alert" className="mt-1.5 text-xs text-rose-600 flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {errors.subject}
              </p>
            )}
          </div>

          {/* Topic / Notes */}
          <div>
            <label htmlFor="session-topic" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Topic / Notes <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              id="session-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              maxLength={120}
              placeholder="e.g., Algebra — Quadratic Equations"
              className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>

          {/* Minutes Studied */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="session-minutes" className="block text-xs font-semibold text-slate-700">
                Minutes Studied <span className="text-rose-500">*</span>
              </label>
              <div className="flex items-center gap-1">
                {[15, 30, 45, 60].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setMinutes(String(preset));
                      if (errors.minutes) setErrors((prev) => ({ ...prev, minutes: undefined }));
                    }}
                    className={`px-2 py-0.5 text-[11px] font-mono tabular-nums rounded-md transition-colors cursor-pointer ${
                      minutes === String(preset)
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {preset}m
                  </button>
                ))}
              </div>
            </div>
            <input
              id="session-minutes"
              type="text"
              inputMode="numeric"
              value={minutes}
              onChange={(e) => {
                setMinutes(e.target.value);
                if (errors.minutes) setErrors((prev) => ({ ...prev, minutes: undefined }));
              }}
              placeholder="e.g., 45"
              aria-invalid={Boolean(errors.minutes)}
              className={`w-full min-h-[44px] px-3.5 py-2 text-sm font-mono tabular-nums bg-white border rounded-xl focus:outline-none focus:ring-2 ${
                errors.minutes
                  ? 'border-rose-400 focus:ring-rose-500'
                  : 'border-slate-300 focus:ring-indigo-500 focus:border-indigo-500'
              }`}
            />
            {errors.minutes && (
              <p role="alert" className="mt-1.5 text-xs text-rose-600 flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {errors.minutes}
              </p>
            )}
          </div>

          {/* Confidence 1-5 Selector */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              Confidence Rating <span className="text-rose-500">*</span>
            </span>
            <div
              role="radiogroup"
              aria-label="Confidence level from 1 to 5"
              className="grid grid-cols-5 gap-1.5 sm:gap-2"
            >
              {CONFIDENCE_LEVELS.map((item) => {
                const selected = confidence === item.level;
                return (
                  <button
                    key={item.level}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setConfidence(item.level);
                      if (errors.confidence) {
                        setErrors((prev) => ({ ...prev, confidence: undefined }));
                      }
                    }}
                    className={`min-h-[56px] px-1 py-2 rounded-xl border text-center transition-colors flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                      selected
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-base font-bold font-mono tabular-nums leading-none">
                      {item.level}
                    </span>
                    <span
                      className={`text-[10px] leading-tight truncate max-w-full px-0.5 ${
                        selected ? 'text-indigo-100' : 'text-slate-500'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
            {errors.confidence && (
              <p role="alert" className="mt-1.5 text-xs text-rose-600 flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {errors.confidence}
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors cursor-pointer"
            >
              {editingSession ? 'Save Changes' : 'Save Session'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
