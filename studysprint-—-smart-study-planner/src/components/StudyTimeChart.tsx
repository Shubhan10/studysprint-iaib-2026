import { BarChart3 } from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartRange, SubjectChartDatum } from '../types';
import { formatCleanHours, formatDuration } from '../utils/dateUtils';

interface StudyTimeChartProps {
  last7DaysData: SubjectChartDatum[];
  allTimeData: SubjectChartDatum[];
  onLogFirst: () => void;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: SubjectChartDatum }>;
}

function ChartTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-slate-900 text-white px-3.5 py-2.5 rounded-xl shadow-lg text-xs">
      <p className="font-semibold text-white mb-1">{item.subject}</p>
      <p className="font-mono tabular-nums text-slate-200">
        {formatCleanHours(item.hours)} hrs · {formatDuration(item.minutes)}
      </p>
    </div>
  );
}

export function StudyTimeChart({
  last7DaysData,
  allTimeData,
  onLogFirst,
}: StudyTimeChartProps) {
  const [range, setRange] = useState<ChartRange>('7d');
  const activeData = range === '7d' ? last7DaysData : allTimeData;
  const totalMinutes = activeData.reduce((sum, item) => sum + item.minutes, 0);

  return (
    <section
      aria-label="Study Time per Subject"
      className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Study Time per Subject</h2>
          <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
            {range === '7d' ? 'Last 7 days' : 'All time'} · {formatDuration(totalMinutes)} total
          </p>
        </div>

        {/* Interactive segmented toggle */}
        <div
          role="group"
          aria-label="Chart time range"
          className="inline-flex items-center p-1 bg-slate-100 rounded-xl self-start sm:self-auto"
        >
          <button
            type="button"
            onClick={() => setRange('7d')}
            className={`min-h-[36px] px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              range === '7d'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Last 7 Days
          </button>
          <button
            type="button"
            onClick={() => setRange('all')}
            className={`min-h-[36px] px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              range === 'all'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Time
          </button>
        </div>
      </div>

      {activeData.length === 0 ? (
        <div className="h-[240px] flex flex-col items-center justify-center text-center px-4">
          <div className="h-11 w-11 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
            <BarChart3 className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-slate-900">
            No study sessions {range === '7d' ? 'in the last 7 days' : 'logged yet'}
          </p>
          <p className="text-xs text-slate-500 mt-1 max-w-xs">
            Log a session to visualize how your study hours are distributed across subjects.
          </p>
          <button
            type="button"
            onClick={onLogFirst}
            className="mt-4 min-h-[44px] px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors cursor-pointer"
          >
            Log Study Session
          </button>
        </div>
      ) : (
        <div className="h-[280px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart
              data={activeData}
              margin={{ top: 10, right: 12, left: -12, bottom: 8 }}
              barCategoryGap="24%"
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
              <XAxis
                dataKey="subject"
                axisLine={false}
                tickLine={false}
                interval={0}
                tick={{ fill: '#475569', fontSize: 12 }}
                tickFormatter={(val: string) =>
                  val.length > 12 ? `${val.slice(0, 11)}…` : val
                }
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748B', fontSize: 11 }}
                tickFormatter={(val: number) => `${val}m`}
                allowDecimals={false}
              />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: '#F1F5F9' }} />
              <Bar dataKey="minutes" radius={[8, 8, 0, 0]} maxBarSize={56}>
                {activeData.map((entry) => (
                  <Cell key={entry.subject} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
