import {CheckCircle2, Layers} from 'lucide-react';
import React from 'react';
import {TranslationPack} from '../i18n/translations';

interface StagePlaceholderViewProps {
  t: TranslationPack;
  moduleTitle: string;
  targetStage: string;
  firestoreCollection: string;
}

export const StagePlaceholderView: React.FC<StagePlaceholderViewProps> = ({
  t,
  moduleTitle,
  targetStage,
  firestoreCollection,
}) => {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <Layers className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-teal-700">
              {t.stageModuleTitle} · {targetStage}
            </p>
            <h2 className="mt-1 text-xl font-semibold text-slate-900">{moduleTitle}</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-2xl">
              {t.stageModuleDesc}
            </p>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-slate-100 grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">Firestore Collection & Rules</p>
            <p className="mt-1 text-sm font-mono font-medium text-slate-900">
              /{firestoreCollection}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">Security Status</p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Schema & RBAC Rules Deployed</span>
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="text-sm font-semibold text-slate-900">Implementation Roadmap</h3>
        <div className="mt-4 divide-y divide-slate-100 text-sm text-slate-600">
          <p className="py-2.5">{t.plannedStage2}</p>
          <p className="py-2.5">{t.plannedStage3}</p>
          <p className="py-2.5">{t.plannedStage4}</p>
        </div>
      </div>
    </div>
  );
};
