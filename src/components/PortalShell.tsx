import {GraduationCap, LogOut, Menu, X} from 'lucide-react';
import React, {useState} from 'react';
import {TranslationPack} from '../i18n/translations';
import {CollegeSettings, LanguageCode, PortalViewMode, UserProfile} from '../types/cms';
import {PWAInstallButton} from './PWAInstallButton';

export interface PortalNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{className?: string}>;
  stageTag?: string;
}

interface PortalShellProps {
  t: TranslationPack;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  userProfile: UserProfile;
  collegeSettings: CollegeSettings | null;
  portalTitle: string;
  activeSection: string;
  onSelectSection: (sectionId: string) => void;
  navItems: PortalNavItem[];
  portalMode: PortalViewMode;
  onSwitchPortalPreview?: (mode: PortalViewMode) => void;
  onSignOut: () => Promise<void>;
  children: React.ReactNode;
}

export const PortalShell: React.FC<PortalShellProps> = ({
  t,
  language,
  onChangeLanguage,
  userProfile,
  collegeSettings,
  portalTitle,
  activeSection,
  onSelectSection,
  navItems,
  portalMode,
  onSwitchPortalPreview,
  onSignOut,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const collegeTitle =
    language === 'ur'
      ? collegeSettings?.collegeNameUr || t.brandName
      : collegeSettings?.collegeNameEn || t.brandName;

  const activeNavItem = navItems.find((item) => item.id === activeSection) || navItems[0];

  const isAdminPreviewingOther =
    userProfile.role === 'admin' && portalMode !== 'admin' && Boolean(onSwitchPortalPreview);

  const handleNavClick = (id: string) => {
    onSelectSection(id);
    setMobileMenuOpen(false);
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-white">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">{collegeTitle}</p>
            <p className="text-xs text-slate-500 truncate">{portalTitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          aria-label={t.close}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label={portalTitle}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeSection;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm transition-colors cursor-pointer ${
                isActive
                  ? 'bg-teal-50 text-teal-800 font-semibold'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 font-medium'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`h-4 w-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-500'}`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.stageTag && (
                <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                  {item.stageTag}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4 space-y-3">
        {userProfile.role === 'admin' && onSwitchPortalPreview && (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-500">{t.previewAs}</p>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
              {(['admin', 'teacher', 'student'] as PortalViewMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onSwitchPortalPreview(mode)}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    portalMode === mode
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode === 'admin'
                    ? language === 'ur'
                      ? 'ایڈمن'
                      : 'Admin'
                    : mode === 'teacher'
                      ? language === 'ur'
                        ? 'استاد'
                        : 'Teacher'
                      : language === 'ur'
                        ? 'طالب علم'
                        : 'Student'}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="pt-1 space-y-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">{userProfile.displayName}</p>
            <p className="text-[11px] text-slate-500 truncate">{userProfile.email}</p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex print:bg-white">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block print:hidden w-[264px] shrink-0 border-e border-slate-200 bg-white sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden print:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] h-full border-e border-slate-200 bg-white">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ms-1 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 truncate">{portalTitle}</span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {activeNavItem?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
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
            <button
              type="button"
              onClick={onSignOut}
              title={t.signOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.signOut}</span>
            </button>
          </div>
        </header>

        {isAdminPreviewingOther && onSwitchPortalPreview && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 print:hidden">
            <span>{t.previewBannerAdmin}</span>
            <button
              type="button"
              onClick={() => onSwitchPortalPreview('admin')}
              className="font-semibold text-amber-950 underline underline-offset-2 hover:no-underline cursor-pointer"
            >
              {t.returnToAdmin}
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto print:p-0 print:max-w-none">{children}</main>
      </div>
    </div>
  );
};
