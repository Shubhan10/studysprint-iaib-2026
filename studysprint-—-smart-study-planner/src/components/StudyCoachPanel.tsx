import { ArrowRight, Compass } from 'lucide-react';
import { CoachRecommendation, SessionFormPrefill } from '../types';

interface StudyCoachPanelProps {
  recommendations: CoachRecommendation[];
  onStartAction: (prefill?: SessionFormPrefill) => void;
}

export function StudyCoachPanel({ recommendations, onStartAction }: StudyCoachPanelProps) {
  return (
    <section
      aria-label="Smart Study Coach"
      className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
    >
      <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Compass className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Smart Study Coach</h2>
            <p className="text-xs text-slate-500">
              Actionable priorities generated from your live study logs, goals, and exam dates
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100">
        {recommendations.map((rec, index) => (
          <div key={rec.id} className="p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                <span className="font-mono tabular-nums font-semibold text-indigo-600">
                  0{index + 1}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-slate-600">{rec.focusLabel}</span>
              </div>
              <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                {rec.headline}
              </h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{rec.detail}</p>
            </div>

            <div>
              <button
                type="button"
                onClick={() =>
                  onStartAction({
                    subject: rec.actionSubject,
                    minutes: rec.suggestedMinutes,
                  })
                }
                className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 transition-colors cursor-pointer"
              >
                {rec.actionSubject ? `Log ${rec.actionSubject} session` : 'Log a study session'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
