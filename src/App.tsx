import {onAuthStateChanged, User} from 'firebase/auth';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AuthLoginScreen} from './components/AuthLoginScreen';
import {ErrorBoundary} from './components/ErrorBoundary';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PendingApprovalScreen} from './components/PendingApprovalScreen';
import {
  BackendSessionStatus,
  consumeGoogleRedirectResult,
  fetchCollegeSettings,
  formatFirebaseAuthError,
  resetAuthSession,
  resolveOrCreateUserProfile,
  signInWithGooglePopup,
  signInWithGoogleRedirect,
  signOutPortal,
  updateOwnPreferences,
  verifyBackendToken,
} from './firebase/authService';
import {auth, testConnection} from './firebase/client';
import {TRANSLATIONS} from './i18n/translations';
import {AdminPortal} from './portals/admin/AdminPortal';
import {StudentPortal} from './portals/student/StudentPortal';
import {TeacherPortal} from './portals/teacher/TeacherPortal';
import {CollegeSettings, LanguageCode, PortalViewMode, UserProfile} from './types/cms';

function PortalRouter() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [collegeSettings, setCollegeSettings] = useState<CollegeSettings | null>(null);
  const [backendSession, setBackendSession] = useState<BackendSessionStatus | null>(null);
  const [language, setLanguage] = useState<LanguageCode>(() => {
    try {
      const saved = localStorage.getItem('alqalam_lang');
      return saved === 'ur' ? 'ur' : 'en';
    } catch {
      return 'en';
    }
  });
  const [portalPreviewMode, setPortalPreviewMode] = useState<PortalViewMode>('admin');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const languageRef = useRef<LanguageCode>(language);

  const t = TRANSLATIONS[language];

  useEffect(() => {
    languageRef.current = language;
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ur' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('alqalam_lang', language);
    } catch {
      // Ignore storage access errors in restricted iframe contexts
    }
  }, [language]);

  useEffect(() => {
    void testConnection();
    void consumeGoogleRedirectResult().catch((err) => {
      const formatted = formatFirebaseAuthError(err, languageRef.current);
      setAuthError(formatted.message);
      setPopupBlocked(formatted.isPopupBlocked);
    });
  }, []);

  const loadAuthenticatedContext = useCallback(async (user: User, preferredLang: LanguageCode) => {
    setIsLoadingProfile(true);
    try {
      const [profile, settings, serverVerification] = await Promise.all([
        resolveOrCreateUserProfile(user, preferredLang),
        fetchCollegeSettings().catch(() => null),
        verifyBackendToken(user),
      ]);
      setUserProfile(profile);
      setCollegeSettings(settings);
      setBackendSession(serverVerification);
      setAuthError(null);
      setPopupBlocked(false);
      if (profile.preferredLanguage === 'en' || profile.preferredLanguage === 'ur') {
        setLanguage(profile.preferredLanguage);
      }
      if (profile.role === 'admin') {
        setPortalPreviewMode('admin');
      } else if (profile.role === 'teacher') {
        setPortalPreviewMode('teacher');
      } else if (profile.role === 'student') {
        setPortalPreviewMode('student');
      }
    } finally {
      setIsLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    let settled = false;
    const fallbackTimer = window.setTimeout(() => {
      if (!settled) {
        setAuthReady(true);
      }
    }, 4000);

    const unsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        settled = true;
        window.clearTimeout(fallbackTimer);
        setFirebaseUser(user);
        if (!user) {
          setUserProfile(null);
          setCollegeSettings(null);
          setBackendSession(null);
          setIsLoadingProfile(false);
          setAuthReady(true);
          return;
        }
        void loadAuthenticatedContext(user, languageRef.current)
          .catch((err) => {
            const formatted = formatFirebaseAuthError(err, languageRef.current);
            setAuthError(formatted.message);
            setPopupBlocked(formatted.isPopupBlocked);
          })
          .finally(() => {
            setAuthReady(true);
          });
      },
      (err) => {
        settled = true;
        window.clearTimeout(fallbackTimer);
        const formatted = formatFirebaseAuthError(err, languageRef.current);
        setAuthError(formatted.message);
        setAuthReady(true);
      },
    );
    return () => {
      window.clearTimeout(fallbackTimer);
      unsubscribe();
    };
  }, [loadAuthenticatedContext]);

  const handleLanguageChange = (nextLang: LanguageCode) => {
    setLanguage(nextLang);
    if (firebaseUser && userProfile) {
      void updateOwnPreferences(firebaseUser.uid, {preferredLanguage: nextLang});
    }
  };

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    setPopupBlocked(false);
    try {
      const user = await signInWithGooglePopup();
      setFirebaseUser(user);
      await loadAuthenticatedContext(user, language);
    } catch (err) {
      const formatted = formatFirebaseAuthError(err, language);
      setAuthError(formatted.message);
      setPopupBlocked(formatted.isPopupBlocked);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignInRedirect = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      const formatted = formatFirebaseAuthError(err, language);
      setAuthError(formatted.message);
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutPortal();
    setFirebaseUser(null);
    setUserProfile(null);
    setCollegeSettings(null);
    setBackendSession(null);
    setAuthError(null);
    setPopupBlocked(false);
  };

  const handleResetSession = async () => {
    await resetAuthSession();
    setFirebaseUser(null);
    setUserProfile(null);
    setCollegeSettings(null);
    setBackendSession(null);
    setAuthError(null);
    setPopupBlocked(false);
  };

  const handleRefreshAccess = async () => {
    if (!firebaseUser) return;
    setIsRefreshing(true);
    try {
      await loadAuthenticatedContext(firebaseUser, language);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSettingsUpdated = async () => {
    const nextSettings = await fetchCollegeSettings();
    setCollegeSettings(nextSettings);
  };

  if (!authReady || (firebaseUser && !userProfile && isLoadingProfile)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 text-center">
          <div className="mx-auto h-8 w-8 rounded-full border-2 border-teal-700 border-t-transparent animate-spin" />
          <p className="mt-4 text-sm font-medium text-slate-700">{t.brandName}</p>
          <p className="mt-1 text-xs text-slate-500">{t.signingIn}</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser || !userProfile) {
    return (
      <>
        <AuthLoginScreen
          t={t}
          language={language}
          onChangeLanguage={handleLanguageChange}
          onSignIn={handleSignIn}
          onSignInRedirect={handleSignInRedirect}
          onResetSession={handleResetSession}
          authError={authError}
          popupBlocked={popupBlocked}
          isSigningIn={isSigningIn || isLoadingProfile}
        />
        <OfflineIndicator t={t} />
      </>
    );
  }

  if (userProfile.status !== 'active' || userProfile.role === 'pending') {
    return (
      <>
        <PendingApprovalScreen
          t={t}
          userProfile={userProfile}
          language={language}
          onChangeLanguage={handleLanguageChange}
          onRefresh={handleRefreshAccess}
          onSignOut={handleSignOut}
          isRefreshing={isRefreshing}
        />
        <OfflineIndicator t={t} />
      </>
    );
  }

  const effectiveMode: PortalViewMode =
    userProfile.role === 'admin'
      ? portalPreviewMode
      : userProfile.role === 'teacher'
        ? 'teacher'
        : 'student';

  return (
    <>
      {effectiveMode === 'admin' && userProfile.role === 'admin' && (
        <AdminPortal
          t={t}
          language={language}
          onChangeLanguage={handleLanguageChange}
          userProfile={userProfile}
          collegeSettings={collegeSettings}
          onSettingsUpdated={handleSettingsUpdated}
          backendSession={backendSession}
          portalMode={effectiveMode}
          onSwitchPortalPreview={setPortalPreviewMode}
          onSignOut={handleSignOut}
        />
      )}

      {effectiveMode === 'teacher' &&
        (userProfile.role === 'teacher' || userProfile.role === 'admin') && (
          <TeacherPortal
            t={t}
            language={language}
            onChangeLanguage={handleLanguageChange}
            userProfile={userProfile}
            collegeSettings={collegeSettings}
            backendSession={backendSession}
            portalMode={effectiveMode}
            onSwitchPortalPreview={
              userProfile.role === 'admin' ? setPortalPreviewMode : undefined
            }
            onSignOut={handleSignOut}
          />
        )}

      {effectiveMode === 'student' && (
        <StudentPortal
          t={t}
          language={language}
          onChangeLanguage={handleLanguageChange}
          userProfile={userProfile}
          collegeSettings={collegeSettings}
          portalMode={effectiveMode}
          onSwitchPortalPreview={
            userProfile.role === 'admin' ? setPortalPreviewMode : undefined
          }
          onSignOut={handleSignOut}
        />
      )}

      <OfflineIndicator t={t} />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PortalRouter />
    </ErrorBoundary>
  );
}
