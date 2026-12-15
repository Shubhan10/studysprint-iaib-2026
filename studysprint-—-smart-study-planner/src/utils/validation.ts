import { ConfidenceLevel } from '../types';
import { diffCalendarDays, getLocalDateString, isValidCalendarDate } from './dateUtils';

export interface SessionFormInput {
  date: string;
  subject: string;
  topic: string;
  minutes: string;
  confidence: number | null;
}

export interface SessionValidationErrors {
  date?: string;
  subject?: string;
  minutes?: string;
  confidence?: string;
}

export interface ValidatedSessionPayload {
  date: string;
  subject: string;
  topic: string;
  minutes: number;
  confidence: ConfidenceLevel;
}

/**
 * Strictly validates a study session submission against all F1 constraints.
 */
export function validateSessionInput(
  input: SessionFormInput,
  todayStr: string = getLocalDateString(),
): { valid: boolean; errors: SessionValidationErrors; payload?: ValidatedSessionPayload } {
  const errors: SessionValidationErrors = {};

  // 1. Date validation: required, real calendar date, not strictly in the future
  const trimmedDate = input.date.trim();
  if (!trimmedDate) {
    errors.date = 'Please choose a study date.';
  } else if (!isValidCalendarDate(trimmedDate)) {
    errors.date = 'Please enter a valid calendar date (YYYY-MM-DD).';
  } else if (diffCalendarDays(trimmedDate, todayStr) < 0) {
    errors.date = 'Study date cannot be in the future.';
  }

  // 2. Subject validation: required, non-whitespace
  const trimmedSubject = input.subject.trim();
  if (!trimmedSubject) {
    errors.subject = 'Please select or enter a subject name.';
  } else if (trimmedSubject.length > 60) {
    errors.subject = 'Subject name must be 60 characters or fewer.';
  }

  // 3. Minutes validation: positive integer between 1 and 1440
  const trimmedMinutes = input.minutes.trim();
  let parsedMinutes = 0;
  if (!trimmedMinutes) {
    errors.minutes = 'Please enter the number of minutes studied.';
  } else if (!/^-?\d+(\.\d+)?$/.test(trimmedMinutes)) {
    errors.minutes = 'Minutes must be a valid whole number.';
  } else {
    const num = Number(trimmedMinutes);
    if (!Number.isFinite(num) || !Number.isInteger(num)) {
      errors.minutes = 'Minutes must be a whole number (no decimals).';
    } else if (num <= 0) {
      errors.minutes = 'Minutes must be greater than 0.';
    } else if (num > 1440) {
      errors.minutes = 'Minutes cannot exceed 1,440 (24 hours in a day).';
    } else {
      parsedMinutes = num;
    }
  }

  // 4. Confidence validation: integer 1..5
  if (
    input.confidence === null ||
    typeof input.confidence !== 'number' ||
    !Number.isInteger(input.confidence) ||
    input.confidence < 1 ||
    input.confidence > 5
  ) {
    errors.confidence = 'Please select a confidence level between 1 and 5.';
  }

  const valid = Object.keys(errors).length === 0;
  if (!valid) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    payload: {
      date: trimmedDate,
      subject: trimmedSubject,
      topic: input.topic.trim(),
      minutes: parsedMinutes,
      confidence: input.confidence as ConfidenceLevel,
    },
  };
}

/**
 * Validates weekly study goal hours (0.5 to 168).
 */
export function validateWeeklyGoal(rawValue: string): { valid: boolean; value?: number; error?: string } {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return { valid: false, error: 'Enter a weekly target between 0.5 and 168 hours.' };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || Number.isNaN(num)) {
    return { valid: false, error: 'Weekly goal must be a valid number.' };
  }
  if (num < 0.5) {
    return { valid: false, error: 'Weekly goal must be at least 0.5 hours.' };
  }
  if (num > 168) {
    return { valid: false, error: 'Weekly goal cannot exceed 168 hours.' };
  }
  return { valid: true, value: Math.round(num * 100) / 100 };
}

export interface ExamFormInput {
  name: string;
  subject: string;
  date: string;
}

export interface ExamValidationErrors {
  name?: string;
  subject?: string;
  date?: string;
}

/**
 * Validates an upcoming exam entry (date must be today or future).
 */
export function validateExamInput(
  input: ExamFormInput,
  todayStr: string = getLocalDateString(),
): { valid: boolean; errors: ExamValidationErrors } {
  const errors: ExamValidationErrors = {};

  if (!input.name.trim()) {
    errors.name = 'Please enter an exam name.';
  } else if (input.name.trim().length > 80) {
    errors.name = 'Exam name must be 80 characters or fewer.';
  }

  if (!input.subject.trim()) {
    errors.subject = 'Please select or enter a subject.';
  }

  const trimmedDate = input.date.trim();
  if (!trimmedDate) {
    errors.date = 'Please pick an exam date.';
  } else if (!isValidCalendarDate(trimmedDate)) {
    errors.date = 'Please enter a valid calendar date.';
  } else if (diffCalendarDays(todayStr, trimmedDate) < 0) {
    errors.date = 'Exam date must be today or in the future.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}
