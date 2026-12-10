import {Clock, LogOut, RefreshCw, ShieldAlert} from 'lucide-react';
import React from 'react';
import {TranslationPack} from '../i18n/translations';
import {LanguageCode, UserProfile} from '../types/cms';

interface PendingApprovalScreenProps {
  t: TranslationPack;
  userProfile: UserProfile;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  onRefresh: () => Promise<void>;
  onSignOut: () => Promise<void>;
  isRefreshing: boolean;
}

export const PendingApprovalScreen: React.FC<PendingApprovalScreenProps> = ({
  t,
  userProfile,
  language,
  onChangeLanguage,
  onRefresh,
  onSignOut,
  isRefreshing,
}) => {
  const isSuspended = userProfile.status === 'suspended';

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-8">
        <div className="flex items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                isSuspended ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'
              }`}
            >
              {isSuspended ? (
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Clock className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">{t.brandName}</p>
              <h1 className="text-lg font-semibold text-slate-900">
                {isSuspended ? t.suspendedTitle : t.pendingTitle}
              </h1>
            </div>
          </div>

          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => onChangeLanguage('en')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                language === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {t.english}
            </button>
            <button
              type="button"
              onClick={() => onChangeLanguage('ur')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                language === 'ur' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {t.urdu}
            </button>
          </div>
        </div>

        <p className="mt-5 text-sm text-slate-600 leading-relaxed">
          {isSuspended ? t.suspendedDesc : t.pendingDesc}
        </p>

        <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500">{t.inviteNameLabel}</span>
            <span className="font-medium text-slate-900">{userProfile.displayName}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500">{t.inviteEmailLabel}</span>
            <span className="font-mono text-slate-900">{userProfile.email}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500">{t.inviteRoleLabel}</span>
            <span className="font-medium text-slate-900">
              {userProfile.role} · {userProfile.status}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{t.refreshAccess}</span>
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
