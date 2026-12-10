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
  Search,
  Settings,
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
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
import {
  linkStudentUserAccount,
  listStudents,
  setStudentStatusAndSync,
} from '../../firebase/studentService';
import {
  linkTeacherUserByEmail,
  listTeachers,
  setTeacherStatusAndSync,
} from '../../firebase/teacherService';
import {TranslationPack} from '../../i18n/translations';
import {
  AcademicSemester,
  BSProgram,
  CollegeSettings,
  LanguageCode,
  PortalNotification,
  PortalViewMode,
  RoleInvite,
  StudentRecord,
  TeacherRecord,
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
  const [teachersList, setTeachersList] = useState<TeacherRecord[]>([]);
  const [studentsList, setStudentsList] = useState<StudentRecord[]>([]);
  const [initMessage, setInitMessage] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);

  // Auto-synced Teacher & Student Access Directory filters & busy state
  const [directorySearch, setDirectorySearch] = useState('');
  const [directoryRoleFilter, setDirectoryRoleFilter] = useState<'teacher' | 'student'>('teacher');
  const [directoryStatusFilter, setDirectoryStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [togglingAccessId, setTogglingAccessId] = useState<string | null>(null);
  const [directoryFeedback, setDirectoryFeedback] = useState<string | null>(null);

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
      const [c, p, s, n, u, inv, tea, stu] = await Promise.all([
        fetchCollectionCountsForAdmin(),
        listActivePrograms(true),
        listActiveSemesters(true),
        listNotificationsForRole('admin', true),
        listAllUsers(),
        listRoleInvites(),
        listTeachers(),
        listStudents(),
      ]);
      setCounts(c);
      setPrograms(p);
      setSemesters(s);
      setNotifications(n);
      setUsersList(u);
      setInvitesList(inv);
      setTeachersList(tea);
      setStudentsList(stu);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const directoryAccessRows = useMemo(() => {
    const userByUidMap = new Map<string, UserProfile>();
    const userByEmailMap = new Map<string, UserProfile>();
    for (const u of usersList) {
      userByUidMap.set(u.uid, u);
      userByEmailMap.set(u.email.toLowerCase(), u);
    }

    const inviteByEmailMap = new Map<string, RoleInvite>();
    for (const inv of invitesList) {
      inviteByEmailMap.set(inv.email.toLowerCase(), inv);
    }

    const programMap = new Map<string, BSProgram>();
    for (const prog of programs) {
      programMap.set(prog.id, prog);
    }

    type DirectoryAccessRow = {
      key: string;
      recordType: 'teacher' | 'student';
      recordId: string;
      code: string;
      fullName: string;
      email: string;
      subtitle: string;
      matchedUser?: UserProfile;
      matchedInvite?: RoleInvite;
      isInactive: boolean;
      teacherRecord?: TeacherRecord;
      studentRecord?: StudentRecord;
    };

    const rows: DirectoryAccessRow[] = [];

    for (const tea of teachersList) {
      const cleanEmail = (tea.email || '').trim().toLowerCase();
      const matchedUser =
        (tea.userUid ? userByUidMap.get(tea.userUid) : undefined) ||
        (cleanEmail ? userByEmailMap.get(cleanEmail) : undefined);
      const matchedInvite = cleanEmail ? inviteByEmailMap.get(cleanEmail) : undefined;
      const isInactive =
        tea.status === 'inactive' ||
        matchedUser?.status === 'suspended' ||
        matchedInvite?.status === 'revoked';

      rows.push({
        key: `tea_${tea.id}`,
        recordType: 'teacher',
        recordId: tea.id,
        code: tea.employeeCode,
        fullName: tea.fullName,
        email: cleanEmail,
        subtitle: [tea.designation, tea.department].filter(Boolean).join(' · ') || '—',
        matchedUser,
        matchedInvite,
        isInactive,
        teacherRecord: tea,
      });
    }

    for (const stu of studentsList) {
      const cleanEmail = (stu.email || '').trim().toLowerCase();
      const matchedUser =
        (stu.userUid ? userByUidMap.get(stu.userUid) : undefined) ||
        (cleanEmail ? userByEmailMap.get(cleanEmail) : undefined);
      const matchedInvite = cleanEmail ? inviteByEmailMap.get(cleanEmail) : undefined;
      const prog = programMap.get(stu.programId);
      const isInactive =
        stu.status === 'inactive' ||
        stu.status === 'withdrawn' ||
        matchedUser?.status === 'suspended' ||
        matchedInvite?.status === 'revoked';

      rows.push({
        key: `stu_${stu.id}`,
        recordType: 'student',
        recordId: stu.id,
        code: stu.rollNumber,
        fullName: stu.fullName,
        email: cleanEmail,
        subtitle: `${prog?.code || stu.programId} · ${t.smSemesterPrefix} ${stu.currentSemester}`,
        matchedUser,
        matchedInvite,
        isInactive,
        studentRecord: stu,
      });
    }

    return rows;
  }, [teachersList, studentsList, usersList, invitesList, programs, t.smSemesterPrefix]);

  const directorySummary = useMemo(() => {
    let teachers = 0;
    let students = 0;
    let activeInTab = 0;
    let inactiveInTab = 0;
    for (const row of directoryAccessRows) {
      if (row.recordType === 'teacher') teachers++;
      else students++;
      if (row.recordType === directoryRoleFilter) {
        if (row.isInactive) inactiveInTab++;
        else activeInTab++;
      }
    }
    return {
      teachers,
      students,
      tabTotal: directoryRoleFilter === 'teacher' ? teachers : students,
      activeInTab,
      inactiveInTab,
    };
  }, [directoryAccessRows, directoryRoleFilter]);

  const filteredDirectoryRows = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    return directoryAccessRows.filter((row) => {
      if (row.recordType !== directoryRoleFilter) return false;
      if (directoryStatusFilter === 'active' && row.isInactive) return false;
      if (directoryStatusFilter === 'inactive' && !row.isInactive) return false;
      if (!q) return true;
      return (
        row.code.toLowerCase().includes(q) ||
        row.fullName.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        row.subtitle.toLowerCase().includes(q)
      );
    });
  }, [directoryAccessRows, directorySearch, directoryRoleFilter, directoryStatusFilter]);

  const handleToggleDirectoryAccess = async (
    row: (typeof directoryAccessRows)[number],
    makeInactive: boolean,
  ) => {
    setTogglingAccessId(row.key);
    setDirectoryFeedback(null);
    try {
      if (row.recordType === 'teacher' && row.teacherRecord) {
        await setTeacherStatusAndSync(
          userProfile.uid,
          row.teacherRecord,
          makeInactive ? 'inactive' : 'active',
          !makeInactive,
        );
      } else if (row.recordType === 'student' && row.studentRecord) {
        await setStudentStatusAndSync(
          userProfile.uid,
          row.studentRecord,
          makeInactive ? 'inactive' : 'active',
          !makeInactive,
        );
      }
      setDirectoryFeedback(makeInactive ? t.raMarkedInactiveMsg : t.raMarkedActiveMsg);
      await loadAdminData();
    } catch (err) {
      setDirectoryFeedback(
        err instanceof Error ? err.message : 'Failed to update portal access status.',
      );
    } finally {
      setTogglingAccessId(null);
    }
  };

  const handleApproveDirectoryRowLogin = async (row: (typeof directoryAccessRows)[number]) => {
    if (!row.email || row.email.length < 3) return;
    setTogglingAccessId(row.key);
    setDirectoryFeedback(null);
    try {
      await createRoleInvite(
        userProfile.uid,
        {
          email: row.email,
          fullName: row.fullName,
          role: row.recordType,
          department: row.teacherRecord?.department,
        },
        row.matchedUser ? 'claimed' : 'pending',
      );
      setDirectoryFeedback(t.savedConfirmation);
      await loadAdminData();
    } catch (err) {
      setDirectoryFeedback(
        err instanceof Error ? err.message : 'Unable to enable portal sign-in.',
      );
    } finally {
      setTogglingAccessId(null);
    }
  };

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
    const targetUser = usersList.find((u) => u.uid === targetUid);
    const cleanEmail = (targetUser?.email || '').trim().toLowerCase();

    const matchedTeacher = teachersList.find(
      (tea) =>
        tea.userUid === targetUid ||
        (cleanEmail.length >= 3 && (tea.email || '').trim().toLowerCase() === cleanEmail),
    );
    const matchedStudent = studentsList.find(
      (stu) =>
        stu.userUid === targetUid ||
        (cleanEmail.length >= 3 && (stu.email || '').trim().toLowerCase() === cleanEmail),
    );

    const linkedRecordId =
      role === 'teacher'
        ? matchedTeacher?.id
        : role === 'student'
          ? matchedStudent?.id
          : undefined;

    await adminUpdateUserRole(targetUid, role, resolvedStatus, undefined, linkedRecordId);

    if (targetUser) {
      if (role === 'teacher' && matchedTeacher) {
        if (resolvedStatus === 'suspended') {
          await setTeacherStatusAndSync(userProfile.uid, matchedTeacher, 'inactive', false);
        } else if (resolvedStatus === 'active' && matchedTeacher.status === 'inactive') {
          await setTeacherStatusAndSync(userProfile.uid, matchedTeacher, 'active', true);
        } else {
          await linkTeacherUserByEmail(targetUser.email, targetUid);
        }
      } else if (role === 'student' && matchedStudent) {
        if (resolvedStatus === 'suspended') {
          await setStudentStatusAndSync(userProfile.uid, matchedStudent, 'inactive', false);
        } else if (
          resolvedStatus === 'active' &&
          (matchedStudent.status === 'inactive' || matchedStudent.status === 'withdrawn')
        ) {
          await setStudentStatusAndSync(userProfile.uid, matchedStudent, 'active', true);
        } else if (matchedStudent.userUid !== targetUid) {
          await linkStudentUserAccount(matchedStudent.id, targetUid);
        }
      }

      const matchingInvite = invitesList.find(
        (inv) => inv.email.toLowerCase() === targetUser.email.toLowerCase(),
      );
      if (matchingInvite) {
        if (resolvedStatus === 'suspended' && matchingInvite.status !== 'revoked') {
          await revokeRoleInvite(matchingInvite.inviteId);
        } else if (
          resolvedStatus === 'active' &&
          (role === 'admin' || role === 'teacher' || role === 'student') &&
          matchingInvite.status !== 'claimed'
        ) {
          await reactivateRoleInvite(matchingInvite.inviteId, role, 'claimed');
        }
      }
    }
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
      {/* Two-Tab Teachers & Students Access Directory */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{t.raDirectoryTitle}</h2>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">{t.raDirectorySubtitle}</p>
          </div>
          {directoryFeedback && (
            <span className="text-xs font-medium text-emerald-700 shrink-0">
              {directoryFeedback}
            </span>
          )}
        </div>

        {/* Dedicated Teachers & Students Tabs */}
        <div className="px-5 pt-4 border-b border-slate-200 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDirectoryRoleFilter('teacher')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              directoryRoleFilter === 'teacher'
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>{t.raTabTeachers}</span>
            <span className="text-xs tabular-nums text-slate-500">
              ({loading ? '—' : directorySummary.teachers})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setDirectoryRoleFilter('student')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              directoryRoleFilter === 'student'
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
            <span>{t.raTabStudents}</span>
            <span className="text-xs tabular-nums text-slate-500">
              ({loading ? '—' : directorySummary.students})
            </span>
          </button>
        </div>

        {/* Tab KPI Strip */}
        <div className="grid grid-cols-3 gap-3 px-5 py-4 bg-slate-50/70 border-b border-slate-200">
          {[
            {
              label: directoryRoleFilter === 'teacher' ? t.raTabTeachers : t.raTabStudents,
              value: directorySummary.tabTotal,
            },
            {label: t.raActiveCount, value: directorySummary.activeInTab},
            {label: t.raInactiveCount, value: directorySummary.inactiveInTab},
          ].map((item) => (
            <div key={item.label} className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
              <p className="text-[11px] text-slate-500">{item.label}</p>
              <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                {loading ? '—' : item.value}
              </p>
            </div>
          ))}
        </div>

        {/* Search & Status Filter */}
        <div className="px-5 py-3.5 border-b border-slate-200 grid gap-3 sm:grid-cols-12 items-center">
          <div className="sm:col-span-8 relative">
            <Search
              className="h-4 w-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={directorySearch}
              onChange={(e) => setDirectorySearch(e.target.value)}
              placeholder={t.raSearchPlaceholder}
              className="w-full rounded-lg border border-slate-300 ps-9 pe-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-4">
            <select
              value={directoryStatusFilter}
              onChange={(e) =>
                setDirectoryStatusFilter(e.target.value as 'all' | 'active' | 'inactive')
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
            >
              <option value="all">{t.raStatusAll}</option>
              <option value="active">{t.raStatusActiveOnly}</option>
              <option value="inactive">{t.raStatusInactiveOnly}</option>
            </select>
          </div>
        </div>

        {/* Desktop Table & Mobile Cards */}
        {loading ? (
          <div className="p-6 space-y-2.5">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="h-9 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredDirectoryRows.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-slate-700">{t.raEmptyTitle}</p>
            <p className="mt-1 text-xs text-slate-500">
              {directoryRoleFilter === 'teacher' ? t.raTeachersEmptyDesc : t.raStudentsEmptyDesc}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-start font-medium">
                      {directoryRoleFilter === 'teacher' ? t.tmEmployeeCode : t.smRollNumber}
                    </th>
                    <th className="px-4 py-3 text-start font-medium">{t.raColNameEmail}</th>
                    <th className="px-4 py-3 text-start font-medium">
                      {directoryRoleFilter === 'teacher'
                        ? `${t.tmDesignation} / ${t.tmDepartment}`
                        : `${t.smProgram} / ${t.smSemester}`}
                    </th>
                    <th className="px-4 py-3 text-start font-medium">{t.raColAccessStatus}</th>
                    <th className="px-4 py-3 text-end font-medium">{t.smActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDirectoryRows.map((row) => {
                    const isBusy = togglingAccessId === row.key;
                    const isSelf = Boolean(row.matchedUser && row.matchedUser.uid === userProfile.uid);
                    return (
                      <tr key={row.key} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                          {row.code}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{row.fullName}</div>
                          <div className="text-xs font-mono text-slate-500">
                            {row.email || t.raAccessNoEmail}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{row.subtitle}</td>
                        <td className="px-4 py-3 text-xs font-semibold">
                          {row.isInactive ? (
                            <span className="text-red-700">{t.raAccessInactive}</span>
                          ) : row.matchedUser ? (
                            <span className="text-emerald-700">{t.raAccessSignedIn}</span>
                          ) : row.matchedInvite?.status === 'pending' ? (
                            <span className="text-amber-700">{t.raAccessInvited}</span>
                          ) : row.email ? (
                            <span className="text-slate-600">{t.raAccessNotInvited}</span>
                          ) : (
                            <span className="text-slate-400">{t.raAccessNoEmail}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-end whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {!row.isInactive &&
                              row.email.length >= 3 &&
                              !row.matchedUser &&
                              row.matchedInvite?.status !== 'pending' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleApproveDirectoryRowLogin(row)}
                                  className="rounded border border-teal-700 px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 disabled:opacity-50 cursor-pointer"
                                >
                                  {t.raEnableLoginBtn}
                                </button>
                              )}
                            {!isSelf &&
                              (row.isInactive ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleToggleDirectoryAccess(row, false)}
                                  className="inline-flex items-center gap-1 rounded bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
                                >
                                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t.raActivateBtn}</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleToggleDirectoryAccess(row, true)}
                                  className="inline-flex items-center gap-1 rounded border border-red-300 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                                >
                                  <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t.raDeactivateBtn}</span>
                                </button>
                              ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-200">
              {filteredDirectoryRows.map((row) => {
                const isBusy = togglingAccessId === row.key;
                const isSelf = Boolean(row.matchedUser && row.matchedUser.uid === userProfile.uid);
                return (
                  <div key={row.key} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-xs font-semibold text-teal-800">{row.code}</p>
                        <h3 className="text-sm font-semibold text-slate-900">{row.fullName}</h3>
                        <p className="text-xs font-mono text-slate-500">
                          {row.email || t.raAccessNoEmail}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          row.isInactive
                            ? 'text-red-700'
                            : row.matchedUser
                              ? 'text-emerald-700'
                              : row.matchedInvite?.status === 'pending'
                                ? 'text-amber-700'
                                : 'text-slate-600'
                        }`}
                      >
                        {row.isInactive
                          ? t.raAccessInactive
                          : row.matchedUser
                            ? t.raAccessSignedIn
                            : row.matchedInvite?.status === 'pending'
                              ? t.raAccessInvited
                              : row.email
                                ? t.raAccessNotInvited
                                : t.raAccessNoEmail}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{row.subtitle}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {!row.isInactive &&
                        row.email.length >= 3 &&
                        !row.matchedUser &&
                        row.matchedInvite?.status !== 'pending' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleApproveDirectoryRowLogin(row)}
                            className="rounded border border-teal-700 px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 disabled:opacity-50 cursor-pointer"
                          >
                            {t.raEnableLoginBtn}
                          </button>
                        )}
                      {!isSelf &&
                        (row.isInactive ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleDirectoryAccess(row, false)}
                            className="inline-flex items-center gap-1 rounded bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
                          >
                            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{t.raActivateBtn}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleDirectoryAccess(row, true)}
                            className="inline-flex items-center gap-1 rounded border border-red-300 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                          >
                            <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{t.raDeactivateBtn}</span>
                          </button>
                        ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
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
                    {u.uid !== userProfile.uid && (
                      <div className="inline-flex items-center gap-2">
                        {(u.role !== 'teacher' || u.status !== 'active') && u.status !== 'suspended' && (
                          <button
                            type="button"
                            onClick={() => void handleUpdateUserRole(u.uid, 'teacher', 'active', u.role)}
                            className="rounded bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
                          >
                            {t.activateTeacherBtn}
                          </button>
                        )}
                        {u.status === 'suspended' ? (
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateUserRole(
                                u.uid,
                                u.role === 'pending' ? 'student' : u.role,
                                'active',
                                u.role,
                              )
                            }
                            className="rounded bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
                          >
                            {t.raActivateBtn}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleUpdateUserRole(u.uid, u.role, 'suspended', u.role)}
                            className="rounded border border-red-300 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            {t.raDeactivateBtn}
                          </button>
                        )}
                      </div>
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
          programs={programs}
          semesters={semesters}
          teachers={teachersList}
          onNavigateToSection={setActiveSection}
          onDataChanged={loadAdminData}
        />
      )}
      {activeSection === 'marks' && (
        <MarksEntryWorkspace
          t={t}
          language={language}
          mode="admin"
          currentUserUid={userProfile.uid}
          programs={programs}
          semesters={semesters}
          teachers={teachersList}
          onNavigateToSection={setActiveSection}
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
