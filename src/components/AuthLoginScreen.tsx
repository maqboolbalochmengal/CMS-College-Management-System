import {ExternalLink, GraduationCap, Languages, Loader2, RotateCcw, ShieldCheck} from 'lucide-react';
import React, {useState} from 'react';
import {TranslationPack} from '../i18n/translations';
import {LanguageCode} from '../types/cms';
import {PWAInstallButton} from './PWAInstallButton';

interface AuthLoginScreenProps {
  t: TranslationPack;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  onSignIn: () => Promise<void>;
  onSignInRedirect: () => Promise<void>;
  onResetSession: () => Promise<void>;
  authError: string | null;
  popupBlocked: boolean;
  isSigningIn: boolean;
}

const CAMPUS_IMAGE_PATH = '/src/assets/images/campus_courtyard_architecture_1796815668155.jpg';

export const AuthLoginScreen: React.FC<AuthLoginScreenProps> = ({
  t,
  language,
  onChangeLanguage,
  onSignIn,
  onSignInRedirect,
  onResetSession,
  authError,
  popupBlocked,
  isSigningIn,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [sessionResetNotice, setSessionResetNotice] = useState(false);

  const handleResetClick = async () => {
    setIsResetting(true);
    setSessionResetNotice(false);
    try {
      await onResetSession();
      setSessionResetNotice(true);
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:grid lg:grid-cols-12 items-stretch">
      <div className="lg:col-span-5 flex flex-col justify-between bg-white px-6 py-8 sm:px-12 lg:px-14 border-b lg:border-b-0 lg:border-e border-slate-200">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-white">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-base font-semibold tracking-tight text-slate-900 truncate">
              {t.brandName}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => onChangeLanguage('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  language === 'en'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.english}
              </button>
              <button
                type="button"
                onClick={() => onChangeLanguage('ur')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  language === 'ur'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.urdu}
              </button>
            </div>
            <PWAInstallButton t={t} />
          </div>
        </div>

        <div className="my-auto py-12 max-w-md">
          <p className="text-xs font-medium text-teal-700 tracking-wide">
            {t.brandSubtitle}
          </p>
          <h1 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 [text-wrap:balance]">
            {t.signInTitle}
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed">
            {t.signInSubtitle}
          </p>

          {authError && (
            <div
              role="alert"
              className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 space-y-2"
            >
              <p>{authError}</p>
              {popupBlocked && (
                <button
                  type="button"
                  onClick={onSignInRedirect}
                  disabled={isSigningIn}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-900 underline underline-offset-2 hover:no-underline cursor-pointer"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {language === 'ur'
                      ? 'ری ڈائریکٹ کے ذریعے سائن ان جاری رکھیں'
                      : 'Continue with Redirect Sign-In'}
                  </span>
                </button>
              )}
            </div>
          )}

          <div className="mt-8 space-y-3">
            <button
              type="button"
              onClick={() => {
                setSessionResetNotice(false);
                void onSignIn();
              }}
              disabled={isSigningIn || isResetting}
              aria-busy={isSigningIn}
              className="w-full inline-flex items-center justify-center gap-3 rounded-lg bg-teal-700 px-5 py-3.5 text-sm font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {isSigningIn ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
              )}
              <span>{isSigningIn ? t.signingIn : t.signInWithGoogle}</span>
            </button>

            <button
              type="button"
              onClick={handleResetClick}
              disabled={isSigningIn || isResetting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <RotateCcw className={`h-3.5 w-3.5 ${isResetting ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>
                {language === 'ur'
                  ? 'لاگ ان سیشن ری سیٹ کریں / دوسرا اکاؤنٹ منتخب کریں'
                  : 'Reset sign-in session / Switch Google account'}
              </span>
            </button>

            {sessionResetNotice && (
              <p className="text-xs text-teal-700 bg-teal-50 border border-teal-200 rounded-lg px-3 py-2">
                {language === 'ur'
                  ? 'سیشن ری سیٹ ہو گیا ہے۔ اب گوگل سے سائن ان کریں اور اگر آپ کا ای میل نظر نہ آئے تو "Use another account" منتخب کریں۔'
                  : 'Sign-in session reset. Click Sign in with Google, and choose "Use another account" in the Google window if your email is not listed.'}
              </p>
            )}
          </div>

          <div className="mt-6 flex items-start gap-2.5 text-xs text-slate-500 leading-relaxed">
            <ShieldCheck className="h-4 w-4 shrink-0 text-teal-700 mt-0.5" aria-hidden="true" />
            <span>{t.authNotice}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 border-t border-slate-100 pt-5">
          <span>{t.portalAdminTitle}</span>
          <span aria-hidden="true">·</span>
          <span>{t.portalTeacherTitle}</span>
          <span aria-hidden="true">·</span>
          <span>{t.portalStudentTitle}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Languages className="h-3.5 w-3.5" aria-hidden="true" />
            <span>English / اردو</span>
          </span>
        </div>
      </div>

      <div className="lg:col-span-7 relative min-h-[280px] lg:min-h-screen bg-slate-900 overflow-hidden">
        {!imgFailed ? (
          <img
            src={CAMPUS_IMAGE_PATH}
            alt="Al-Qalam BS College Courtyard"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-teal-900 via-slate-900 to-slate-950 flex items-center justify-center p-12">
            <GraduationCap className="h-24 w-24 text-teal-400/30" aria-hidden="true" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent flex flex-col justify-end p-8 sm:p-12">
          <div className="max-w-xl text-white">
            <p className="text-xs font-medium text-teal-300">
              {language === 'ur' ? 'بیچلر آف اسٹڈیز (BS) 4 سالہ نظام' : '4-Year Semester Credit System'}
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight [text-wrap:balance]">
              {language === 'ur'
                ? 'طلباء، اساتذہ اور امتحانات کا مربوط تعلیمی نظام'
                : 'Unified Academic Records for BS Programs, Faculty & Students'}
            </h2>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-300">
              <span>{t.stage1Badge}</span>
              <span aria-hidden="true">·</span>
              <span>Firebase Auth & Firestore RBAC</span>
              <span aria-hidden="true">·</span>
              <span>PWA Ready</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
