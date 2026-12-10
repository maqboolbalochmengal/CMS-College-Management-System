import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardEdit,
  ClipboardList,
  Database,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import React, {useCallback, useEffect, useState} from 'react';
import {PortalNavItem, PortalShell} from '../../components/PortalShell';
import {StudentManagementView} from './StudentManagementView';
import {TeacherManagementView} from './TeacherManagementView';
import {ProgramsSemestersView} from './ProgramsSemestersView';
import {SubjectsManagementView} from './SubjectsManagementView';
import {AdmissionsManagementView} from './AdmissionsManagementView';
import {ExaminationsManagementView} from './ExaminationsManagementView';
import {AttendanceWorkspace} from '../../components/AttendanceWorkspace';
import {MarksEntryWorkspace} from '../../components/MarksEntryWorkspace';
import {PrintableTranscriptView} from '../../components/PrintableTranscriptView';
import {ResultsCgpaEngineView} from './ResultsCgpaEngineView';
import {InstitutionalReportsView} from './InstitutionalReportsView';
import {NotificationsManagementView} from './NotificationsManagementView';
import {
  adminUpdateUserRole,
  BackendSessionStatus,
  createRoleInvite,
  deleteRoleInvite,
  fetchCollectionCountsForAdmin,
  initializeCollegeStructure,
  listActivePrograms,
  listActiveSemesters,
  listAllUsers,
  listNotificationsForRole,
  listRoleInvites,
  reactivateRoleInvite,
  revokeRoleInvite,
  saveCollegeSettings,
} from '../../firebase/authService';
import {linkTeacherUserByEmail} from '../../firebase/teacherService';
import {TranslationPack} from '../../i18n/translations';
import {
  AcademicSemester,
  BSProgram,
  CollegeSettings,
  LanguageCode,
  PortalNotification,
  PortalViewMode,
  RoleInvite,
  UserProfile,
  UserRole,
  UserStatus,
} from '../../types/cms';

interface AdminPortalProps {
  t: TranslationPack;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  userProfile: UserProfile;
  collegeSettings: CollegeSettings | null;
  onSettingsUpdated: () => Promise<void>;
  backendSession: BackendSessionStatus | null;
  portalMode: PortalViewMode;
  onSwitchPortalPreview: (mode: PortalViewMode) => void;
  onSignOut: () => Promise<void>;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  t,
  language,
  onChangeLanguage,
  userProfile,
  collegeSettings,
  onSettingsUpdated,
  backendSession,
  portalMode,
  onSwitchPortalPreview,
  onSignOut,
}) => {
  const [activeSection, setActiveSection] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState({
    users: 0,
    programs: 0,
    students: 0,
    teachers: 0,
    admissions: 0,
    exams: 0,
  });
  const [programs, setPrograms] = useState<BSProgram[]>([]);
  const [semesters, setSemesters] = useState<AcademicSemester[]>([]);
  const [notifications, setNotifications] = useState<PortalNotification[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [invitesList, setInvitesList] = useState<RoleInvite[]>([]);
  const [initMessage, setInitMessage] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);

  // Invite form state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'teacher' | 'student'>('teacher');
  const [inviteDept, setInviteDept] = useState('');
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteFeedback, setInviteFeedback] = useState<string | null>(null);

  // Settings form state
  const [collegeNameEn, setCollegeNameEn] = useState(
    collegeSettings?.collegeNameEn || 'Al-Qalam Government BS College',
  );
  const [collegeNameUr, setCollegeNameUr] = useState(
    collegeSettings?.collegeNameUr || 'القلم گورنمنٹ بی ایس کالج',
  );
  const [cityEn, setCityEn] = useState(collegeSettings?.cityEn || 'Quetta');
  const [cityUr, setCityUr] = useState(collegeSettings?.cityUr || 'کوئٹہ');
  const [sessionCode, setSessionCode] = useState(
    collegeSettings?.currentAcademicSession || 'Fall 2026',
  );
  const [passingGpa, setPassingGpa] = useState(String(collegeSettings?.passingGpa ?? 2.0));
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [settingsBusy, setSettingsBusy] = useState(false);

  useEffect(() => {
    if (collegeSettings) {
      setCollegeNameEn(collegeSettings.collegeNameEn);
      setCollegeNameUr(collegeSettings.collegeNameUr);
      setCityEn(collegeSettings.cityEn || '');
      setCityUr(collegeSettings.cityUr || '');
      setSessionCode(collegeSettings.currentAcademicSession);
      setPassingGpa(String(collegeSettings.passingGpa));
    }
  }, [collegeSettings]);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [c, p, s, n, u, inv] = await Promise.all([
        fetchCollectionCountsForAdmin(),
        listActivePrograms(true),
        listActiveSemesters(true),
        listNotificationsForRole('admin', true),
        listAllUsers(),
        listRoleInvites(),
      ]);
      setCounts(c);
      setPrograms(p);
      setSemesters(s);
      setNotifications(n);
      setUsersList(u);
      setInvitesList(inv);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const handleInitializeStructure = async () => {
    setIsInitializing(true);
    setInitMessage(null);
    try {
      await initializeCollegeStructure(userProfile.uid);
      await onSettingsUpdated();
      await loadAdminData();
      setInitMessage(t.initCollegeDone);
    } finally {
      setIsInitializing(false);
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !inviteName.trim()) return;
    setInviteBusy(true);
    setInviteFeedback(null);
    try {
      const cleanEmail = inviteEmail.trim().toLowerCase();
      const existingUser = usersList.find((u) => u.email.toLowerCase() === cleanEmail);
      if (existingUser && existingUser.uid !== userProfile.uid) {
        await adminUpdateUserRole(existingUser.uid, inviteRole, 'active', inviteDept || undefined);
        if (inviteRole === 'teacher') {
          await linkTeacherUserByEmail(cleanEmail, existingUser.uid);
        }
      }
      await createRoleInvite(
        userProfile.uid,
        {
          email: inviteEmail,
          fullName: inviteName,
          role: inviteRole,
          department: inviteDept,
        },
        existingUser ? 'claimed' : 'pending',
      );
      setInviteEmail('');
      setInviteName('');
      setInviteDept('');
      setInviteFeedback(t.savedConfirmation);
      await loadAdminData();
    } catch (err) {
      setInviteFeedback(err instanceof Error ? err.message : 'Unable to save role invite.');
    } finally {
      setInviteBusy(false);
    }
  };

  const handleUpdateUserRole = async (
    targetUid: string,
    role: UserRole,
    status: UserStatus,
    previousRole?: UserRole,
  ) => {
    const resolvedStatus: UserStatus =
      previousRole === 'pending' && role !== 'pending' && status === 'pending'
        ? 'active'
        : status;
    await adminUpdateUserRole(targetUid, role, resolvedStatus);
    const targetUser = usersList.find((u) => u.uid === targetUid);
    if (targetUser && role === 'teacher') {
      await linkTeacherUserByEmail(targetUser.email, targetUid);
      const matchingInvite = invitesList.find(
        (inv) => inv.email.toLowerCase() === targetUser.email.toLowerCase(),
      );
      if (matchingInvite && matchingInvite.status !== 'claimed') {
        await reactivateRoleInvite(matchingInvite.inviteId, 'teacher', 'claimed');
      }
    }
    await loadAdminData();
  };

  const handleRevokeInvite = async (inviteId: string) => {
    await revokeRoleInvite(inviteId);
    await loadAdminData();
  };

  const handleRestoreInviteAsTeacher = async (inv: RoleInvite) => {
    setInviteBusy(true);
    setInviteFeedback(null);
    try {
      const cleanEmail = inv.email.toLowerCase();
      const existingUser = usersList.find((u) => u.email.toLowerCase() === cleanEmail);
      if (existingUser && existingUser.uid !== userProfile.uid) {
        await adminUpdateUserRole(existingUser.uid, 'teacher', 'active', inv.department);
        await linkTeacherUserByEmail(cleanEmail, existingUser.uid);
      }
      await reactivateRoleInvite(inv.inviteId, 'teacher', existingUser ? 'claimed' : 'pending');
      setInviteFeedback(t.savedConfirmation);
      await loadAdminData();
    } catch (err) {
      setInviteFeedback(err instanceof Error ? err.message : 'Unable to restore teacher role.');
    } finally {
      setInviteBusy(false);
    }
  };

  const handleDeleteInvite = async (inviteId: string) => {
    await deleteRoleInvite(inviteId);
    await loadAdminData();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsBusy(true);
    setSettingsSaved(false);
    try {
      const parsedGpa = Math.min(4, Math.max(0, Number(passingGpa) || 2.0));
      await saveCollegeSettings(userProfile.uid, {
        collegeNameEn,
        collegeNameUr,
        cityEn,
        cityUr,
        currentAcademicSession: sessionCode,
        passingGpa: parsedGpa,
      });
      await onSettingsUpdated();
      setSettingsSaved(true);
    } finally {
      setSettingsBusy(false);
    }
  };

  const navItems: PortalNavItem[] = [
    {id: 'dashboard', label: t.navDashboard, icon: LayoutDashboard},
    {id: 'access', label: t.navAccessRoles, icon: ShieldCheck},
    {id: 'settings', label: t.navCollegeSettings, icon: Settings},
    {id: 'students', label: t.navStudents, icon: GraduationCap},
    {id: 'teachers', label: t.navTeachers, icon: Users},
    {id: 'programs', label: t.navPrograms, icon: BookOpen},
    {id: 'subjects', label: t.navSubjects, icon: ClipboardList},
    {id: 'admissions', label: t.navAdmissions, icon: UserPlus},
    {id: 'exams', label: t.navExams, icon: FileSpreadsheet},
    {id: 'attendance', label: t.navAttendance, icon: CalendarCheck},
    {id: 'marks', label: t.navMarksEntry, icon: ClipboardEdit},
    {id: 'results', label: t.navResults, icon: Award},
    {id: 'transcripts', label: t.navTranscripts, icon: FileSpreadsheet},
    {id: 'reports', label: t.navReports, icon: BarChart3},
    {id: 'notices', label: t.navNotifications, icon: Bell},
  ];

  const renderDashboard = () => (
    <div className="space-y-6">
      {/* Stage 1 Action Header */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-teal-700">{t.stage1Badge}</p>
          <h1 className="mt-1 text-xl sm:text-2xl font-semibold text-slate-900">
            {t.stage1Title}
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">{t.stage1Summary}</p>
          {initMessage && (
            <p className="mt-2 text-xs font-medium text-emerald-700">{initMessage}</p>
          )}
        </div>
        {programs.length === 0 && (
          <button
            type="button"
            onClick={handleInitializeStructure}
            disabled={isInitializing}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 transition-colors shrink-0 cursor-pointer"
          >
            <Database className="h-4 w-4" aria-hidden="true" />
            <span>{isInitializing ? t.initializing : t.initCollegeBtn}</span>
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          {label: t.kpiTotalUsers, value: counts.users},
          {label: t.kpiBsPrograms, value: counts.programs},
          {label: t.kpiEnrolledStudents, value: counts.students},
          {label: t.kpiFacultyMembers, value: counts.teachers},
          {label: t.kpiAdmissions, value: counts.admissions},
          {label: t.kpiScheduledExams, value: counts.exams},
        ].map((metric) => (
          <div key={metric.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500 truncate">{metric.label}</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
              {loading ? '—' : metric.value}
            </p>
          </div>
        ))}
      </div>

      {/* Two-Column Operational Overview */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* BS Programs Table */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold text-slate-900">{t.activeProgramsHeading}</h2>
            <span className="text-xs text-slate-500 tabular-nums">{programs.length}</span>
          </div>
          {programs.length === 0 ? (
            <div className="p-6 text-sm text-slate-500 leading-relaxed">{t.emptyPrograms}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3 text-start font-medium">Code</th>
                    <th className="px-5 py-3 text-start font-medium">Program Title</th>
                    <th className="px-5 py-3 text-end font-medium">Semesters</th>
                    <th className="px-5 py-3 text-end font-medium">Credits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {programs.map((prog) => (
                    <tr key={prog.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-mono text-xs font-medium text-teal-800">
                        {prog.code}
                      </td>
                      <td className="px-5 py-3 text-slate-900">
                        <div className="font-medium">
                          {language === 'ur' ? prog.nameUr : prog.nameEn}
                        </div>
                        <div className="text-xs text-slate-500">{prog.department}</div>
                      </td>
                      <td className="px-5 py-3 text-end tabular-nums text-slate-700">
                        {prog.totalSemesters}
                      </td>
                      <td className="px-5 py-3 text-end tabular-nums text-slate-700">
                        {prog.totalCreditHours}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Architecture & Verification Card + Semesters */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">{t.architectureCardTitle}</h2>
            <div className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-3 py-2 border-b border-slate-100">
                <span className="text-slate-600">{t.firestoreConnectedLabel}</span>
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Active</span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-2 border-b border-slate-100">
                <span className="text-slate-600">
                  {backendSession?.verified ? t.backendVerifiedLabel : t.backendCheckingLabel}
                </span>
                <span className="font-mono text-slate-800">
                  {backendSession?.verified ? 'HTTP 200 OK' : 'Pending'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <span className="text-slate-600">{t.sessionLabel}</span>
                <span className="font-medium text-slate-900">
                  {collegeSettings?.currentAcademicSession || 'Fall 2026'}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">{t.activeSemestersHeading}</h2>
            {semesters.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">—</p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {semesters.map((sem) => (
                  <div key={sem.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-medium text-slate-900">
                        {language === 'ur' ? sem.titleUr : sem.titleEn}
                      </p>
                      <p className="font-mono text-slate-500">{sem.code}</p>
                    </div>
                    <span className="font-medium text-teal-700 capitalize">{sem.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Notifications */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">{t.notificationsHeading}</h2>
        {notifications.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">{t.emptyNotifications}</p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {notifications.map((note) => (
              <div key={note.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-medium text-slate-900">
                    {language === 'ur' ? note.titleUr : note.titleEn}
                  </h3>
                  <span className="text-xs text-slate-500">{note.targetRole}</span>
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  {language === 'ur' ? note.bodyUr : note.bodyEn}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const renderAccessRoles = () => (
    <div className="space-y-6">
      {/* Invite Form */}
      <form
        onSubmit={handleCreateInvite}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <h2 className="text-base font-semibold text-slate-900">{t.inviteFormTitle}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {t.inviteEmailLabel}
            </label>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="faculty@college.edu.pk"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {t.inviteNameLabel}
            </label>
            <input
              type="text"
              required
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="Dr. Tariq Mehmood"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {t.inviteRoleLabel}
            </label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as 'admin' | 'teacher' | 'student')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white focus:border-teal-700 focus:outline-none"
            >
              <option value="teacher">{t.roleTeacher}</option>
              <option value="student">{t.roleStudent}</option>
              <option value="admin">{t.roleAdmin}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {t.inviteDeptLabel}
            </label>
            <input
              type="text"
              value={inviteDept}
              onChange={(e) => setInviteDept(e.target.value)}
              placeholder="Computer Science"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={inviteBusy}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {t.sendInviteBtn}
          </button>
          {inviteFeedback && <span className="text-xs text-emerald-700">{inviteFeedback}</span>}
        </div>
      </form>

      {/* Invites List */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 space-y-1">
          <h2 className="text-sm font-semibold text-slate-900">{t.pendingInvitesTitle}</h2>
          <p className="text-xs text-slate-500">{t.inviteStatusLegend}</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3 text-start font-medium">Name</th>
                <th className="px-5 py-3 text-start font-medium">Email</th>
                <th className="px-5 py-3 text-start font-medium">Role</th>
                <th className="px-5 py-3 text-start font-medium">Status</th>
                <th className="px-5 py-3 text-end font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invitesList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-4 text-slate-500 text-xs">
                    No invitations created yet.
                  </td>
                </tr>
              ) : (
                invitesList.map((inv) => (
                  <tr key={inv.inviteId}>
                    <td className="px-5 py-3 font-medium text-slate-900">{inv.fullName}</td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-600">{inv.email}</td>
                    <td className="px-5 py-3 capitalize text-slate-700">{inv.role}</td>
                    <td
                      className={`px-5 py-3 font-medium ${
                        inv.status === 'revoked'
                          ? 'text-red-700'
                          : inv.status === 'claimed'
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                      }`}
                    >
                      <span className="capitalize">{inv.status}</span>
                      {inv.status === 'pending' && (
                        <span className="ms-1.5 text-xs font-normal text-slate-500">
                          · {t.awaitingSignInHint}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-end whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        {inv.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => void handleRevokeInvite(inv.inviteId)}
                            className="text-xs font-medium text-red-700 hover:underline cursor-pointer"
                          >
                            {t.revokeBtn}
                          </button>
                        )}
                        {inv.status === 'revoked' && (
                          <>
                            <button
                              type="button"
                              disabled={inviteBusy}
                              onClick={() => void handleRestoreInviteAsTeacher(inv)}
                              className="rounded bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                            >
                              {t.restoreTeacherBtn}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteInvite(inv.inviteId)}
                              className="text-xs font-medium text-slate-500 hover:text-red-700 hover:underline cursor-pointer"
                            >
                              {t.smDelete}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Registered Users Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">{t.registeredUsersTitle}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3 text-start font-medium">Name</th>
                <th className="px-5 py-3 text-start font-medium">Email</th>
                <th className="px-5 py-3 text-start font-medium">Role</th>
                <th className="px-5 py-3 text-start font-medium">Status</th>
                <th className="px-5 py-3 text-end font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {usersList.map((u) => (
                <tr key={u.uid}>
                  <td className="px-5 py-3 font-medium text-slate-900">{u.displayName}</td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-600">{u.email}</td>
                  <td className="px-5 py-3">
                    <select
                      value={u.role}
                      disabled={u.uid === userProfile.uid}
                      onChange={(e) =>
                        void handleUpdateUserRole(
                          u.uid,
                          e.target.value as UserRole,
                          u.status,
                          u.role,
                        )
                      }
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 disabled:opacity-60"
                    >
                      <option value="admin">{t.roleAdmin}</option>
                      <option value="teacher">{t.roleTeacher}</option>
                      <option value="student">{t.roleStudent}</option>
                      <option value="pending">{t.rolePending}</option>
                    </select>
                  </td>
                  <td className="px-5 py-3">
                    <select
                      value={u.status}
                      disabled={u.uid === userProfile.uid}
                      onChange={(e) =>
                        void handleUpdateUserRole(u.uid, u.role, e.target.value as UserStatus)
                      }
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 disabled:opacity-60"
                    >
                      <option value="active">{t.statusActive}</option>
                      <option value="pending">{t.statusPending}</option>
                      <option value="suspended">{t.statusSuspended}</option>
                    </select>
                  </td>
                  <td className="px-5 py-3 text-end whitespace-nowrap">
                    {u.uid !== userProfile.uid && (u.role !== 'teacher' || u.status !== 'active') && (
                      <button
                        type="button"
                        onClick={() => void handleUpdateUserRole(u.uid, 'teacher', 'active', u.role)}
                        className="rounded bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
                      >
                        {t.activateTeacherBtn}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderSettings = () => (
    <form
      onSubmit={handleSaveSettings}
      className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 max-w-3xl"
    >
      <h2 className="text-base font-semibold text-slate-900">{t.collegeSettingsTitle}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            {t.collegeNameEnLabel}
          </label>
          <input
            type="text"
            required
            value={collegeNameEn}
            onChange={(e) => setCollegeNameEn(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            {t.collegeNameUrLabel}
          </label>
          <input
            type="text"
            required
            dir="rtl"
            value={collegeNameUr}
            onChange={(e) => setCollegeNameUr(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">{t.cityEnLabel}</label>
          <input
            type="text"
            value={cityEn}
            onChange={(e) => setCityEn(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">{t.cityUrLabel}</label>
          <input
            type="text"
            dir="rtl"
            value={cityUr}
            onChange={(e) => setCityUr(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">{t.sessionLabel}</label>
          <input
            type="text"
            required
            value={sessionCode}
            onChange={(e) => setSessionCode(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            {t.passingGpaLabel}
          </label>
          <input
            type="number"
            step="0.1"
            min="0"
            max="4"
            required
            value={passingGpa}
            onChange={(e) => setPassingGpa(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={settingsBusy}
          className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
        >
          {t.saveSettingsBtn}
        </button>
        {settingsSaved && <span className="text-xs text-emerald-700">{t.savedConfirmation}</span>}
      </div>
    </form>
  );

  return (
    <PortalShell
      t={t}
      language={language}
      onChangeLanguage={onChangeLanguage}
      userProfile={userProfile}
      collegeSettings={collegeSettings}
      portalTitle={t.portalAdminTitle}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      navItems={navItems}
      portalMode={portalMode}
      onSwitchPortalPreview={onSwitchPortalPreview}
      onSignOut={onSignOut}
    >
      {activeSection === 'dashboard' && renderDashboard()}
      {activeSection === 'access' && renderAccessRoles()}
      {activeSection === 'settings' && renderSettings()}
      {activeSection === 'students' && (
        <StudentManagementView
          t={t}
          language={language}
          adminUid={userProfile.uid}
          programs={programs}
          usersList={usersList}
          invitesList={invitesList}
          defaultBatch={collegeSettings?.currentAcademicSession || 'Fall 2026'}
          onInitializePrograms={handleInitializeStructure}
          onDataChanged={loadAdminData}
        />
      )}
      {activeSection === 'teachers' && (
        <TeacherManagementView
          t={t}
          adminUid={userProfile.uid}
          programs={programs}
          usersList={usersList}
          invitesList={invitesList}
          onDataChanged={loadAdminData}
        />
      )}
      {activeSection === 'programs' && (
        <ProgramsSemestersView
          t={t}
          language={language}
          onInitializeStructure={handleInitializeStructure}
          onDataChanged={loadAdminData}
        />
      )}
      {activeSection === 'subjects' && (
        <SubjectsManagementView
          t={t}
          language={language}
          programs={programs}
          usersList={usersList}
          onInitializePrograms={handleInitializeStructure}
          onDataChanged={loadAdminData}
        />
      )}
      {activeSection === 'admissions' && (
        <AdmissionsManagementView
          t={t}
          language={language}
          adminUid={userProfile.uid}
          programs={programs}
          usersList={usersList}
          defaultBatch={collegeSettings?.currentAcademicSession || 'Fall 2026'}
          onInitializePrograms={handleInitializeStructure}
          onDataChanged={loadAdminData}
        />
      )}
      {activeSection === 'exams' && (
        <ExaminationsManagementView
          t={t}
          language={language}
          semesters={semesters}
          onDataChanged={loadAdminData}
        />
      )}
      {activeSection === 'attendance' && (
        <AttendanceWorkspace
          t={t}
          language={language}
          mode="admin"
          currentUserUid={userProfile.uid}
          onDataChanged={loadAdminData}
        />
      )}
      {activeSection === 'marks' && (
        <MarksEntryWorkspace
          t={t}
          language={language}
          mode="admin"
          currentUserUid={userProfile.uid}
          semesters={semesters}
          onDataChanged={loadAdminData}
        />
      )}
      {activeSection === 'results' && (
        <ResultsCgpaEngineView
          t={t}
          language={language}
          programs={programs}
          semesters={semesters}
          passingGpa={collegeSettings?.passingGpa ?? 2.0}
          onDataChanged={loadAdminData}
        />
      )}
      {activeSection === 'transcripts' && (
        <PrintableTranscriptView
          t={t}
          language={language}
          mode="admin"
          programs={programs}
          semesters={semesters}
          collegeSettings={collegeSettings}
        />
      )}
      {activeSection === 'reports' && (
        <InstitutionalReportsView
          t={t}
          language={language}
          programs={programs}
          semesters={semesters}
          collegeSettings={collegeSettings}
        />
      )}
      {activeSection === 'notices' && (
        <NotificationsManagementView
          t={t}
          language={language}
          adminUid={userProfile.uid}
          onDataChanged={loadAdminData}
        />
      )}
    </PortalShell>
  );
};
