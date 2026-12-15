import {
  AlertCircle,
  BookOpen,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { CONFIDENCE_LEVELS, QuickDateRange, StudySession } from '../types';
import { sortSessionsNewestFirst } from '../utils/analytics';
import {
  formatDisplayDate,
  formatDuration,
  isWithinLast30Days,
  isWithinLast7Days,
  shiftLocalDate,
} from '../utils/dateUtils';
import { getSubjectColor } from '../utils/subjectColors';

interface HistoryViewProps {
  sessions: StudySession[];
  todayStr: string;
  onEditSession: (session: StudySession) => void;
  onDeleteSession: (session: StudySession) => void;
  onOpenLogModal: () => void;
}

type ActiveRangeState = QuickDateRange | 'custom';

function ConfidenceMeter({ level }: { level: number }) {
  const meta = CONFIDENCE_LEVELS.find((c) => c.level === level) ?? CONFIDENCE_LEVELS[2];
  return (
    <div className="inline-flex items-center gap-2">
      <div className="flex items-center gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <span
            key={n}
            className={`h-2 w-1.5 rounded-xs ${n <= level ? meta.barColor : 'bg-slate-200'}`}
          />
        ))}
      </div>
      <span className={`text-xs font-medium whitespace-nowrap ${meta.textColor}`}>
        <span className="font-mono tabular-nums">{level}/5</span> · {meta.label}
      </span>
    </div>
  );
}

export function HistoryView({
  sessions,
  todayStr,
  onEditSession,
  onDeleteSession,
  onOpenLogModal,
}: HistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [quickRange, setQuickRange] = useState<ActiveRangeState>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const sortedSessions = useMemo(() => sortSessionsNewestFirst(sessions), [sessions]);

  const loggedSubjects = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sortedSessions) {
      const key = s.subject.trim().toLowerCase();
      if (!map.has(key)) map.set(key, s.subject.trim());
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [sortedSessions]);

  const isDateRangeInverted = Boolean(fromDate && toDate && fromDate > toDate);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    subjectFilter !== 'all' ||
    quickRange !== 'all' ||
    fromDate !== '' ||
    toDate !== '';

  function handleQuickRange(range: QuickDateRange) {
    setQuickRange(range);
    if (range === 'all') {
      setFromDate('');
      setToDate('');
    } else if (range === '7d') {
      setFromDate(shiftLocalDate(todayStr, -6));
      setToDate(todayStr);
    } else if (range === '30d') {
      setFromDate(shiftLocalDate(todayStr, -29));
      setToDate(todayStr);
    }
  }

  function handleFromChange(val: string) {
    setFromDate(val);
    setQuickRange(val === '' && toDate === '' ? 'all' : 'custom');
  }

  function handleToChange(val: string) {
    setToDate(val);
    setQuickRange(fromDate === '' && val === '' ? 'all' : 'custom');
  }

  function handleClearFilters() {
    setSearchQuery('');
    setSubjectFilter('all');
    setQuickRange('all');
    setFromDate('');
    setToDate('');
  }

  const filteredSessions = useMemo(() => {
    if (isDateRangeInverted) return [];

    const query = searchQuery.trim().toLowerCase();

    return sortedSessions.filter((session) => {
      // Search across Subject and Topic
      if (query) {
        const matchesSubject = session.subject.toLowerCase().includes(query);
        const matchesTopic = session.topic.toLowerCase().includes(query);
        if (!matchesSubject && !matchesTopic) return false;
      }

      // Subject filter
      if (
        subjectFilter !== 'all' &&
        session.subject.trim().toLowerCase() !== subjectFilter.toLowerCase()
      ) {
        return false;
      }

      // Quick range or custom From/To date bounds
      if (quickRange === '7d' && !isWithinLast7Days(session.date, todayStr)) {
        return false;
      }
      if (quickRange === '30d' && !isWithinLast30Days(session.date, todayStr)) {
        return false;
      }
      if (fromDate && session.date < fromDate) {
        return false;
      }
      if (toDate && session.date > toDate) {
        return false;
      }

      return true;
    });
  }, [
    sortedSessions,
    searchQuery,
    subjectFilter,
    quickRange,
    fromDate,
    toDate,
    todayStr,
    isDateRangeInverted,
  ]);

  const filteredTotalMinutes = useMemo(
    () => filteredSessions.reduce((sum, s) => sum + s.minutes, 0),
    [filteredSessions],
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Study History
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Sorted newest first · Edit or delete any session to recalculate analytics instantly
          </p>
        </div>

        <p className="text-xs sm:text-sm font-mono tabular-nums text-slate-600">
          Showing <span className="font-semibold text-slate-900">{filteredSessions.length}</span> of{' '}
          <span className="font-semibold text-slate-900">{sessions.length}</span>{' '}
          {sessions.length === 1 ? 'session' : 'sessions'} ·{' '}
          <span className="font-semibold text-indigo-700">
            {formatDuration(filteredTotalMinutes)}
          </span>
        </p>
      </div>

      {/* F4: Compact Filter & Search Bar */}
      <section
        aria-label="Filter study sessions"
        className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Live Search */}
          <div className="md:col-span-5 relative">
            <label htmlFor="history-search" className="sr-only">
              Search by subject or topic
            </label>
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="history-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search subject or topic..."
              className="w-full min-h-[44px] pl-10 pr-9 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search query"
                className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Subject Dropdown */}
          <div className="md:col-span-3">
            <label htmlFor="history-subject-filter" className="sr-only">
              Filter by subject
            </label>
            <select
              id="history-subject-filter"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="all">All Subjects</option>
              {loggedSubjects.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>

          {/* From & To Date Inputs */}
          <div className="md:col-span-4 grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="filter-from-date" className="sr-only">
                From date
              </label>
              <input
                id="filter-from-date"
                type="date"
                value={fromDate}
                max={todayStr}
                onChange={(e) => handleFromChange(e.target.value)}
                aria-label="From date"
                className="w-full min-h-[44px] px-2.5 py-2 text-xs sm:text-sm font-mono bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label htmlFor="filter-to-date" className="sr-only">
                To date
              </label>
              <input
                id="filter-to-date"
                type="date"
                value={toDate}
                max={todayStr}
                onChange={(e) => handleToChange(e.target.value)}
                aria-label="To date"
                className="w-full min-h-[44px] px-2.5 py-2 text-xs sm:text-sm font-mono bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Quick-filter segmented bar + Clear Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div
            role="group"
            aria-label="Quick date range filters"
            className="inline-flex items-center p-1 bg-slate-100 rounded-xl"
          >
            {(
              [
                { id: 'all', label: 'All Time' },
                { id: '7d', label: 'Last 7 Days' },
                { id: '30d', label: 'Last 30 Days' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleQuickRange(opt.id)}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  quickRange === opt.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Clear Filters
            </button>
          )}
        </div>

        {/* Inline Warning when From > To */}
        {isDateRangeInverted && (
          <div
            role="alert"
            className="flex items-start gap-2.5 px-3.5 py-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800"
          >
            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              Start date (<strong>From</strong>) is after end date (<strong>To</strong>). Adjust the
              date range or clear filters to view matching sessions.
            </span>
          </div>
        )}
      </section>

      {/* Empty States or Session List */}
      {sessions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
            <BookOpen className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">No study sessions logged yet</h2>
          <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
            Log your first study session to start tracking weekly hours, streaks, and subject
            confidence.
          </p>
          <button
            type="button"
            onClick={onOpenLogModal}
            className="mt-5 min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Log First Session
          </button>
        </div>
      ) : filteredSessions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">No matching sessions</h2>
          <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
            {isDateRangeInverted
              ? 'Your selected start date is later than your end date.'
              : 'Try broadening your search text, subject selection, or date range.'}
          </p>
          <button
            type="button"
            onClick={handleClearFilters}
            className="mt-4 min-h-[44px] px-4 py-2 text-sm font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <>
          {/* Mobile Card Layout (< 768px) */}
          <div className="md:hidden space-y-3">
            {filteredSessions.map((session) => {
              const color = getSubjectColor(session.subject);
              return (
                <article
                  key={session.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 rounded-full shrink-0 ${color.swatchClass}`}
                          aria-hidden="true"
                        />
                        <h3 className={`text-sm font-semibold truncate ${color.textClass}`}>
                          {session.subject}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                        {formatDisplayDate(session.date, todayStr)}
                      </p>
                    </div>
                    <span className="text-sm font-semibold font-mono tabular-nums text-slate-900 shrink-0">
                      {formatDuration(session.minutes)}
                    </span>
                  </div>

                  {session.topic && (
                    <p className="text-sm text-slate-700 leading-snug">{session.topic}</p>
                  )}

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <ConfidenceMeter level={session.confidence} />
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditSession(session)}
                        aria-label={`Edit ${session.subject} session`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 hover:text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSession(session)}
                        aria-label={`Delete ${session.subject} session`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop High-Density Table (>= 768px) */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                    <th className="py-3 px-5">Date</th>
                    <th className="py-3 px-4">Subject</th>
                    <th className="py-3 px-4">Topic / Notes</th>
                    <th className="py-3 px-4 text-right">Duration</th>
                    <th className="py-3 px-4">Confidence</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredSessions.map((session) => {
                    const color = getSubjectColor(session.subject);
                    return (
                      <tr
                        key={session.id}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-3.5 px-5 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                          {formatDisplayDate(session.date, todayStr)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className={`h-2 w-2 rounded-full shrink-0 ${color.swatchClass}`}
                              aria-hidden="true"
                            />
                            <span className={`font-semibold ${color.textClass}`}>
                              {session.subject}
                            </span>
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 max-w-xs truncate">
                          {session.topic || <span className="text-slate-400">—</span>}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                          {formatDuration(session.minutes)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <ConfidenceMeter level={session.confidence} />
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => onEditSession(session)}
                              className="min-h-[36px] px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteSession(session)}
                              className="min-h-[36px] px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
