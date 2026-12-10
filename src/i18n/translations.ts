import {LanguageCode} from '../types/cms';

export interface TranslationPack {
  brandName: string;
  brandSubtitle: string;
  signInTitle: string;
  signInSubtitle: string;
  signInWithGoogle: string;
  signingIn: string;
  authNotice: string;
  languageLabel: string;
  english: string;
  urdu: string;
  signOut: string;
  installApp: string;
  installOnIOS: string;
  iosGuideTitle: string;
  iosGuideStep1: string;
  iosGuideStep2: string;
  close: string;
  offlineBanner: string;
  pendingTitle: string;
  pendingDesc: string;
  suspendedTitle: string;
  suspendedDesc: string;
  refreshAccess: string;
  roleAdmin: string;
  roleTeacher: string;
  roleStudent: string;
  rolePending: string;
  statusActive: string;
  statusPending: string;
  statusSuspended: string;
  portalAdminTitle: string;
  portalTeacherTitle: string;
  portalStudentTitle: string;
  previewBannerAdmin: string;
  returnToAdmin: string;
  previewAs: string;
  stage1Badge: string;
  stage1Title: string;
  stage1Summary: string;
  initCollegeBtn: string;
  initCollegeDone: string;
  initializing: string;
  // Admin nav
  navDashboard: string;
  navStudents: string;
  navTeachers: string;
  navPrograms: string;
  navSubjects: string;
  navAdmissions: string;
  navExams: string;
  navResults: string;
  navTranscripts: string;
  navAttendance: string;
  navReports: string;
  navAccessRoles: string;
  navCollegeSettings: string;
  // Teacher nav
  navTeacherProfile: string;
  navAssignedSubjects: string;
  navClassLists: string;
  navTeacherAttendance: string;
  navMarksEntry: string;
  navResultSubmission: string;
  // Student nav
  navStudentProfile: string;
  navSemesterResults: string;
  navCgpa: string;
  navStudentAttendance: string;
  navStudentTranscript: string;
  navNotifications: string;
  // Dashboard cards & tables
  kpiTotalUsers: string;
  kpiBsPrograms: string;
  kpiEnrolledStudents: string;
  kpiFacultyMembers: string;
  kpiAdmissions: string;
  kpiScheduledExams: string;
  activeProgramsHeading: string;
  activeSemestersHeading: string;
  notificationsHeading: string;
  emptyPrograms: string;
  emptyNotifications: string;
  stageModuleTitle: string;
  stageModuleDesc: string;
  plannedStage2: string;
  plannedStage3: string;
  plannedStage4: string;
  // Access & Roles
  inviteFormTitle: string;
  inviteEmailLabel: string;
  inviteNameLabel: string;
  inviteRoleLabel: string;
  inviteDeptLabel: string;
  sendInviteBtn: string;
  registeredUsersTitle: string;
  pendingInvitesTitle: string;
  revokeBtn: string;
  restoreTeacherBtn: string;
  activateTeacherBtn: string;
  awaitingSignInHint: string;
  inviteStatusLegend: string;
  saveRoleBtn: string;
  // Settings
  collegeSettingsTitle: string;
  collegeNameEnLabel: string;
  collegeNameUrLabel: string;
  cityEnLabel: string;
  cityUrLabel: string;
  sessionLabel: string;
  passingGpaLabel: string;
  saveSettingsBtn: string;
  savedConfirmation: string;
  // Architecture & Database Blueprint view
  architectureCardTitle: string;
  backendVerifiedLabel: string;
  backendCheckingLabel: string;
  firestoreConnectedLabel: string;
  // Student Management (Stage 2)
  smTitle: string;
  smSubtitle: string;
  smAddStudent: string;
  smEditStudent: string;
  smStudentDetails: string;
  smSearchPlaceholder: string;
  smAllPrograms: string;
  smAllSemesters: string;
  smAllStatuses: string;
  smTotalStudents: string;
  smActiveStudents: string;
  smProbationStudents: string;
  smGraduatedStudents: string;
  smRollNumber: string;
  smFullName: string;
  smFatherName: string;
  smEmail: string;
  smPhone: string;
  smProgram: string;
  smSemester: string;
  smBatch: string;
  smCgpa: string;
  smStatus: string;
  smPortalAccess: string;
  smActions: string;
  smStatusActive: string;
  smStatusProbation: string;
  smStatusGraduated: string;
  smStatusWithdrawn: string;
  smStatusInactive: string;
  smLinked: string;
  smInvitePending: string;
  smUnlinked: string;
  smLinkNow: string;
  smInviteCheckbox: string;
  smSaveStudent: string;
  smCancel: string;
  smDelete: string;
  smConfirmDelete: string;
  smBatchDeleteSelected: string;
  smBatchDeleting: string;
  batchSelectAll: string;
  batchClearSelection: string;
  batchSelectedCount: string;
  batchDeleteConfirmPrompt: string;
  batchDeleteSuccess: string;
  smEmptyTitle: string;
  smEmptyDesc: string;
  smNeedProgramNotice: string;
  smSemesterPrefix: string;
  smNoRecordLinked: string;
  smSelectProgramPlaceholder: string;
  smSelectSemesterPlaceholder: string;
  smSelectProgramSemFirstHint: string;
  smEntryType: string;
  smEntryNew: string;
  smEntryMigrated: string;
  smPrevRecordType: string;
  smPrevTypeCgpa: string;
  smPrevTypePercentage: string;
  smPrevCgpaLabel: string;
  smPrevPercentageLabel: string;
  smPrevCollegeLabel: string;
  smPrevCollegePlaceholder: string;
  smMigratedScoreRequiredHint: string;
  // Teacher Management (Stage 2)
  tmTitle: string;
  tmSubtitle: string;
  tmAddTeacher: string;
  tmEditTeacher: string;
  tmTeacherDetails: string;
  tmSearchPlaceholder: string;
  tmAllDepartments: string;
  tmAllStatuses: string;
  tmTotalTeachers: string;
  tmActiveTeachers: string;
  tmOnLeaveTeachers: string;
  tmInactiveTeachers: string;
  tmEmployeeCode: string;
  tmFullName: string;
  tmEmail: string;
  tmDesignation: string;
  tmDepartment: string;
  tmQualification: string;
  tmStatus: string;
  tmPortalAccess: string;
  tmActions: string;
  tmStatusActive: string;
  tmStatusOnLeave: string;
  tmStatusInactive: string;
  tmInviteCheckbox: string;
  tmSaveTeacher: string;
  tmEmptyTitle: string;
  tmEmptyDesc: string;
  tmNoRecordLinked: string;
  tmEditQualification: string;
  tmSelectDepartmentPlaceholder: string;
  tmSelectDesignationPlaceholder: string;
  tmOtherCustomOption: string;
  tmCustomDepartmentPlaceholder: string;
  tmCustomDesignationPlaceholder: string;
  tmSelectDeptDesigFirstHint: string;
  tmBatchDefaultsHeading: string;
  tmBatchSelectDefaultsFirstHint: string;
  // BS Programs & Semesters (Stage 2)
  pmTitle: string;
  pmSubtitle: string;
  pmTabPrograms: string;
  pmTabSemesters: string;
  pmAddProgram: string;
  pmEditProgram: string;
  pmSaveProgram: string;
  pmProgramCode: string;
  pmProgramNameEn: string;
  pmProgramNameUr: string;
  pmDepartment: string;
  pmTotalSemesters: string;
  pmTotalCredits: string;
  pmProgramActive: string;
  pmProgramInactive: string;
  pmSearchPrograms: string;
  pmAddSemester: string;
  pmEditSemester: string;
  pmSaveSemester: string;
  pmSemesterCode: string;
  pmSemesterTitleEn: string;
  pmSemesterTitleUr: string;
  pmSemesterNumber: string;
  pmSemesterStatus: string;
  pmStatusUpcoming: string;
  pmStatusActive: string;
  pmStatusCompleted: string;
  pmStatusArchived: string;
  pmSearchSemesters: string;
  pmTotalProgramsKpi: string;
  pmActiveProgramsKpi: string;
  pmTotalSemestersKpi: string;
  pmActiveSemestersKpi: string;
  pmEmptyProgramsTitle: string;
  pmEmptyProgramsDesc: string;
  pmEmptySemestersTitle: string;
  pmEmptySemestersDesc: string;
  pmCodeFormatHint: string;
  // Subjects & Courses (Stage 2)
  subTitle: string;
  subSubtitle: string;
  subAddSubject: string;
  subEditSubject: string;
  subSaveSubject: string;
  subCode: string;
  subTitleEn: string;
  subTitleUr: string;
  subProgram: string;
  subSemester: string;
  subCreditHours: string;
  subInstructor: string;
  subUnassigned: string;
  subStatus: string;
  subActive: string;
  subInactive: string;
  subSearchPlaceholder: string;
  subTotalSubjects: string;
  subActiveSubjects: string;
  subAssignedCount: string;
  subTotalCredits: string;
  subEmptyTitle: string;
  subEmptyDesc: string;
  subNeedProgramNotice: string;
  subNoAssignedSubjectsDesc: string;
  subTeacherLinkHint: string;
  subSelectProgramSemesterFirstHint: string;
  subBatchDefaultsHeading: string;
  subBatchSelectDefaultsFirstHint: string;
  // Admissions Management (Stage 2)
  admTitle: string;
  admSubtitle: string;
  admAddApplication: string;
  admEditApplication: string;
  admSaveApplication: string;
  admApplicantName: string;
  admEmail: string;
  admPhone: string;
  admProgram: string;
  admMeritScore: string;
  admStatus: string;
  admStatusSubmitted: string;
  admStatusUnderReview: string;
  admStatusApproved: string;
  admStatusRejected: string;
  admStatusEnrolled: string;
  admSearchPlaceholder: string;
  admTotalApplications: string;
  admUnderReviewCount: string;
  admApprovedCount: string;
  admEnrolledCount: string;
  admEnrollBtn: string;
  admEnrollTitle: string;
  admEnrollSubmit: string;
  admEmptyTitle: string;
  admEmptyDesc: string;
  admNeedProgramNotice: string;
  admMeritHint: string;
  // Examinations & Class Lists (Stage 3 Step 1)
  exmTitle: string;
  exmSubtitle: string;
  exmTabExams: string;
  exmTabRosters: string;
  exmAddExam: string;
  exmEditExam: string;
  exmSaveExam: string;
  exmSubject: string;
  exmSemester: string;
  exmType: string;
  exmTypeSessional: string;
  exmTypeMidterm: string;
  exmTypeFinal: string;
  exmTypePractical: string;
  exmMaxMarks: string;
  exmExamDate: string;
  exmPublished: string;
  exmDraft: string;
  exmPublishToggle: string;
  exmTotalExamsKpi: string;
  exmPublishedExamsKpi: string;
  exmTotalEnrollmentsKpi: string;
  exmActiveRostersKpi: string;
  exmEmptyTitle: string;
  exmEmptyDesc: string;
  exmNeedPrereqNotice: string;
  clsEnrollStudent: string;
  clsBulkEnrollBtn: string;
  clsBulkEnrollTitle: string;
  clsBulkEnrollDesc: string;
  clsStudent: string;
  clsStatusEnrolled: string;
  clsStatusDropped: string;
  clsStatusCompleted: string;
  clsEmptyTitle: string;
  clsEmptyDesc: string;
  clsTeacherSubtitle: string;
  clsNoRosterTeacherDesc: string;
  clsTotalStudentsInRoster: string;
  clsScheduledExamsLabel: string;
  // Attendance (Stage 3 Step 2)
  attTitle: string;
  attAdminSubtitle: string;
  attTeacherSubtitle: string;
  attStudentSubtitle: string;
  attSessionDate: string;
  attMarkAllPresent: string;
  attMarkAllAbsent: string;
  attSaveAttendance: string;
  attSaving: string;
  attSavedMsg: string;
  attPresent: string;
  attAbsent: string;
  attLate: string;
  attExcused: string;
  attTotalMarked: string;
  attPresentCount: string;
  attAbsentCount: string;
  attLateExcusedCount: string;
  attPercentage: string;
  attRosterHeading: string;
  attHistoryHeading: string;
  attNoSubjectsDesc: string;
  attNoStudentsDesc: string;
  attNoRecordsStudentDesc: string;
  attAllDates: string;
  attEligible: string;
  attShortage: string;
  attFilterProgram: string;
  attFilterSemester: string;
  attAllPrograms: string;
  attAllSemesters: string;
  attAutoFoundEligible: string;
  attQuickEnrollBtn: string;
  attEnrolling: string;
  attEnrolledSuccess: string;
  attEnrollGuidanceTitle: string;
  attEnrollGuidanceDesc: string;
  attTotalStudentsInDb: string;
  attEligibleReadyToEnroll: string;
  attOpenClassListsBtn: string;
  attOpenStudentsBtn: string;
  attMismatchSemNotice: string;
  // Marks Entry & Result Submission (Stage 3 Step 3)
  mrkTitle: string;
  mrkAdminSubtitle: string;
  mrkTeacherSubtitle: string;
  mrkSubmissionSubtitle: string;
  mrkStudentSubtitle: string;
  mrkTabEntry: string;
  mrkTabSubmission: string;
  mrkSelectExam: string;
  mrkObtainedMarks: string;
  mrkGrade: string;
  mrkGradePoint: string;
  mrkPercentage: string;
  mrkSaveDraft: string;
  mrkSaving: string;
  mrkSavedMsg: string;
  mrkSubmitLock: string;
  mrkSubmitting: string;
  mrkSubmittedMsg: string;
  mrkPublishResults: string;
  mrkUnpublishResults: string;
  mrkUnlockMarks: string;
  mrkPublishedMsg: string;
  mrkUnlockedMsg: string;
  mrkTotalEntriesKpi: string;
  mrkLockedCountKpi: string;
  mrkPublishedCountKpi: string;
  mrkClassAvgKpi: string;
  mrkStateNotEntered: string;
  mrkStateDraft: string;
  mrkStateSubmittedLocked: string;
  mrkStatePublished: string;
  mrkNoExamsDesc: string;
  mrkNoStudentsDesc: string;
  mrkNoPublishedResultsDesc: string;
  mrkLockedBanner: string;
  mrkLockWarning: string;
  mrkStudentAvgGpa: string;
  mrkFilterProgram: string;
  mrkFilterSemester: string;
  mrkFilterSubject: string;
  mrkAllPrograms: string;
  mrkAllSemesters: string;
  mrkQuickCreateExam: string;
  mrkCreateMidtermBtn: string;
  mrkCreateFinalBtn: string;
  mrkCreateSessionalBtn: string;
  mrkAutoFoundEligible: string;
  mrkQuickEnrollBtn: string;
  mrkExamCreatedMsg: string;
  // Results & CGPA Engine (Stage 4 Step 1)
  cgpAdminTitle: string;
  cgpAdminSubtitle: string;
  cgpStudentTitle: string;
  cgpStudentSubtitle: string;
  cgpPublishedOnlyScope: string;
  cgpAllMarksScope: string;
  cgpSyncAllBtn: string;
  cgpSyncing: string;
  cgpSyncedMsg: string;
  cgpStudentsAssessedKpi: string;
  cgpAvgCgpaKpi: string;
  cgpGoodStandingKpi: string;
  cgpProbationKpi: string;
  cgpComputedCgpa: string;
  cgpStoredCgpa: string;
  cgpCreditsEarned: string;
  cgpQualityPoints: string;
  cgpStanding: string;
  cgpStandingGood: string;
  cgpStandingProbation: string;
  cgpStandingPending: string;
  cgpSyncNeeded: string;
  cgpInSync: string;
  cgpViewBreakdown: string;
  cgpSemesterSgpTitle: string;
  cgpCourseBreakdownTitle: string;
  cgpSgpaLabel: string;
  cgpEmptyLedgerDesc: string;
  cgpEmptyStudentDesc: string;
  // Printable Transcripts (Stage 4 Step 2)
  trnAdminTitle: string;
  trnAdminSubtitle: string;
  trnStudentTitle: string;
  trnStudentSubtitle: string;
  trnPrintBtn: string;
  trnSelectStudent: string;
  trnOfficialHeading: string;
  trnProvisionalTag: string;
  trnIssueDate: string;
  trnAttemptedCredits: string;
  trnEarnedCredits: string;
  trnGradingLegend: string;
  trnControllerSign: string;
  trnPrincipalSign: string;
  trnNoStudentsDesc: string;
  trnNoMarksDesc: string;
  // Institutional Reports (Stage 4 Step 3)
  repTitle: string;
  repSubtitle: string;
  repExportCsv: string;
  repPrintReport: string;
  repTabPrograms: string;
  repTabAttendance: string;
  repTabResults: string;
  repTabAdmissionsFaculty: string;
  repKpiActiveStudents: string;
  repKpiOverallAttendance: string;
  repKpiAdmissionConversion: string;
  repAllCourses: string;
  repShortageOnly: string;
  repSessionsMarked: string;
  repAttended: string;
  repCourseCount: string;
  repGradeDistribution: string;
  repGradeCount: string;
  repSharePct: string;
  repProbationRiskList: string;
  repAdmissionsFunnel: string;
  repFacultyWorkload: string;
  repAvgMerit: string;
  repConversionRate: string;
  repNoRecordsYet: string;
  // Teacher Portal Dashboard & Quick Actions
  tpDashboardHeading: string;
  tpDashboardSubheading: string;
  tpRefreshBtn: string;
  tpQuickActions: string;
  tpOpenClassList: string;
  tpTakeAttendance: string;
  tpEnterMarks: string;
  tpSubmitResults: string;
  tpCourseLoadHeading: string;
  tpEnrolledCount: string;
  tpAttendanceSessions: string;
  tpSubmittedMarksKpi: string;
  tpExportRosterCsv: string;
  tpRosterPrintHeading: string;
  tpAdminPreviewOverviewHeading: string;
  tpPreviewNotSignedInNote: string;
  tpPreviewTeacherLabel: string;
  tpPreviewAllTeachers: string;
  // Notices & Circulars Management
  ntcTitle: string;
  ntcSubtitle: string;
  ntcAddBtn: string;
  ntcEditTitle: string;
  ntcSaveBtn: string;
  ntcAudienceLabel: string;
  ntcAudienceAll: string;
  ntcAudienceTeacher: string;
  ntcAudienceStudent: string;
  ntcAudienceAdmin: string;
  ntcTitleEn: string;
  ntcTitleUr: string;
  ntcBodyEn: string;
  ntcBodyUr: string;
  ntcTotalKpi: string;
  ntcAllPortalsKpi: string;
  ntcTeacherKpi: string;
  ntcStudentKpi: string;
  ntcSearchPlaceholder: string;
  ntcEmptyTitle: string;
  ntcEmptyDesc: string;
  // Batch Import (Excel / Word / Paste) & Inline Reassignment
  batchTabManual: string;
  batchTabBulk: string;
  batchImportBtn: string;
  batchUploadLabel: string;
  batchUploadHint: string;
  batchDownloadExcel: string;
  batchDownloadWord: string;
  batchPasteLabel: string;
  batchPastePlaceholder: string;
  batchParseBtn: string;
  batchDefaultsHeading: string;
  batchSelectDefaultsFirstHint: string;
  batchPreviewHeading: string;
  batchImportAllBtn: string;
  batchImporting: string;
  batchRemoveRow: string;
  batchClearAll: string;
  batchRowReady: string;
  batchRowDuplicate: string;
  batchRowInvalid: string;
  batchRequiredStudentHint: string;
  batchRequiredTeacherHint: string;
  batchRequiredSubjectHint: string;
  batchNoValidRows: string;
  batchSuccessSummary: string;
  subAssignTeacherInline: string;
  subReassignedToast: string;
  subTitleMutualHint: string;
  // Auto-Synced Teachers & Students Role Access Directory
  raDirectoryTitle: string;
  raDirectorySubtitle: string;
  raKpiTotal: string;
  raKpiTeachers: string;
  raKpiStudents: string;
  raKpiActiveInactive: string;
  raSearchPlaceholder: string;
  raFilterAll: string;
  raFilterTeachers: string;
  raFilterStudents: string;
  raStatusAll: string;
  raStatusActiveOnly: string;
  raStatusInactiveOnly: string;
  raEmptyTitle: string;
  raEmptyDesc: string;
  raColCode: string;
  raColNameEmail: string;
  raColRole: string;
  raColDeptProgram: string;
  raColAccessStatus: string;
  raAccessInactive: string;
  raAccessSignedIn: string;
  raAccessInvited: string;
  raAccessNotInvited: string;
  raAccessNoEmail: string;
  raEnableLoginBtn: string;
  raActivateBtn: string;
  raDeactivateBtn: string;
  raMarkedInactiveMsg: string;
  raMarkedActiveMsg: string;
  raTabTeachers: string;
  raTabStudents: string;
  raActiveCount: string;
  raInactiveCount: string;
  raTeachersEmptyDesc: string;
  raStudentsEmptyDesc: string;
}

export const TRANSLATIONS: Record<LanguageCode, TranslationPack> = {
  en: {
    brandName: 'Al-Qalam BS College',
    brandSubtitle: 'Bachelor of Studies Management Portal',
    signInTitle: 'Academic & Administrative Portal',
    signInSubtitle:
      'Sign in with your institutional Google account. Access permissions for Admin, Teacher, and Student portals are enforced by Firebase Authentication and Cloud Firestore rules.',
    signInWithGoogle: 'Sign in with Google',
    signingIn: 'Verifying account...',
    authNotice:
      'New users without an admin invitation are placed in Pending Approval until an administrator assigns their portal role.',
    languageLabel: 'Language',
    english: 'English',
    urdu: 'اردو',
    signOut: 'Sign Out',
    installApp: 'Install App',
    installOnIOS: 'Install on iOS',
    iosGuideTitle: 'Install on iPhone / iPad',
    iosGuideStep1: '1. Tap the Share button in the Safari toolbar.',
    iosGuideStep2: '2. Scroll down and tap Add to Home Screen.',
    close: 'Close',
    offlineBanner: 'Offline Mode — Showing cached portal data.',
    pendingTitle: 'Account Pending Role Approval',
    pendingDesc:
      'Your Google account is verified, but an administrator must assign your role (Admin, Teacher, or Student) before you can enter a portal.',
    suspendedTitle: 'Account Access Suspended',
    suspendedDesc:
      'Your portal access is currently suspended. Please contact the college registrar or system administrator.',
    refreshAccess: 'Refresh Access Status',
    roleAdmin: 'Administrator',
    roleTeacher: 'Faculty Teacher',
    roleStudent: 'BS Student',
    rolePending: 'Pending Approval',
    statusActive: 'Active',
    statusPending: 'Pending',
    statusSuspended: 'Suspended',
    portalAdminTitle: 'Admin Portal',
    portalTeacherTitle: 'Teacher Portal',
    portalStudentTitle: 'Student Portal',
    previewBannerAdmin: 'Administrator Layout Preview — RBAC remains restricted to your Admin session.',
    returnToAdmin: 'Return to Admin',
    previewAs: 'Preview Portal:',
    stage1Badge: 'Stage 1 Foundation Active',
    stage1Title: 'Architecture, Firestore RBAC & Bilingual Portal Shells',
    stage1Summary:
      'Firebase Authentication, hardened Cloud Firestore rules, Node.js token verification, PWA installability, and all three role-based dashboards are live.',
    initCollegeBtn: 'Initialize Starter BS Programs & Settings',
    initCollegeDone: 'Starter BS structure initialized in Firestore.',
    initializing: 'Initializing...',
    navDashboard: 'Dashboard',
    navStudents: 'Student Management',
    navTeachers: 'Teacher Management',
    navPrograms: 'BS Programs & Semesters',
    navSubjects: 'Subjects & Courses',
    navAdmissions: 'Admissions',
    navExams: 'Examinations',
    navResults: 'Results & CGPA',
    navTranscripts: 'Transcripts',
    navAttendance: 'Attendance',
    navReports: 'Reports',
    navAccessRoles: 'Users & Role Access',
    navCollegeSettings: 'College Settings',
    navTeacherProfile: 'Teacher Profile',
    navAssignedSubjects: 'Assigned Subjects',
    navClassLists: 'Class Lists',
    navTeacherAttendance: 'Attendance',
    navMarksEntry: 'Marks Entry',
    navResultSubmission: 'Result Submission',
    navStudentProfile: 'Student Profile',
    navSemesterResults: 'Semester Results',
    navCgpa: 'CGPA Overview',
    navStudentAttendance: 'Attendance',
    navStudentTranscript: 'Transcript',
    navNotifications: 'Notifications',
    kpiTotalUsers: 'Registered Accounts',
    kpiBsPrograms: 'BS Programs',
    kpiEnrolledStudents: 'BS Students',
    kpiFacultyMembers: 'Faculty Teachers',
    kpiAdmissions: 'Admissions',
    kpiScheduledExams: 'Scheduled Exams',
    activeProgramsHeading: 'Configured BS Programs',
    activeSemestersHeading: 'Academic Semesters',
    notificationsHeading: 'Institutional Notifications',
    emptyPrograms:
      'No BS programs created in Firestore yet. Click "Initialize Starter BS Programs & Settings" above to create the initial college configuration.',
    emptyNotifications: 'No notifications posted for this portal yet.',
    stageModuleTitle: 'Scheduled for Next Build Stage',
    stageModuleDesc:
      'This module layout and its Firestore security rules + schema collections are already provisioned in Stage 1. Full interactive workflows will be built in the upcoming stage once you verify Stage 1.',
    plannedStage2: 'Stage 2: BS Programs, Semesters, Subjects, Student & Teacher Management',
    plannedStage3: 'Stage 3: Teacher Class Lists, Attendance Tracking, Exams, Marks Entry & Result Submission',
    plannedStage4: 'Stage 4: Official CGPA Engine, Printable Bilingual Transcripts & Institutional Reports',
    inviteFormTitle: 'Pre-Approve User Role by Email',
    inviteEmailLabel: 'Google Account Email',
    inviteNameLabel: 'Full Name',
    inviteRoleLabel: 'Assigned Portal Role',
    inviteDeptLabel: 'Department (Optional)',
    sendInviteBtn: 'Create Role Invite',
    registeredUsersTitle: 'Registered Portal Users',
    pendingInvitesTitle: 'Role Invitations',
    revokeBtn: 'Revoke',
    restoreTeacherBtn: 'Restore as Teacher',
    activateTeacherBtn: 'Activate as Teacher',
    awaitingSignInHint: 'Awaiting Google sign-in',
    inviteStatusLegend: 'Pending = waiting for Google sign-in · Claimed = user signed in & active · Revoked = cancelled (click Restore as Teacher to re-enable access)',
    saveRoleBtn: 'Update',
    collegeSettingsTitle: 'Institution & Academic Session Settings',
    collegeNameEnLabel: 'College Name (English)',
    collegeNameUrLabel: 'College Name (Urdu)',
    cityEnLabel: 'City (English)',
    cityUrLabel: 'City (Urdu)',
    sessionLabel: 'Current Academic Session',
    passingGpaLabel: 'Minimum Passing GPA',
    saveSettingsBtn: 'Save Settings',
    savedConfirmation: 'Saved to Firestore.',
    architectureCardTitle: 'System Architecture & Verification',
    backendVerifiedLabel: 'Node.js API Token Verified',
    backendCheckingLabel: 'Verifying Server Session...',
    firestoreConnectedLabel: 'Cloud Firestore Connected',
    smTitle: 'BS Student Management',
    smSubtitle: 'Register, search, and maintain permanent Bachelor of Studies student records in Cloud Firestore.',
    smAddStudent: 'Add Student',
    smEditStudent: 'Edit Student',
    smStudentDetails: 'Student Academic Profile',
    smSearchPlaceholder: 'Search by roll no, name, father name, or email...',
    smAllPrograms: 'All Programs',
    smAllSemesters: 'All Semesters',
    smAllStatuses: 'All Statuses',
    smTotalStudents: 'Total Students',
    smActiveStudents: 'Active',
    smProbationStudents: 'Probation',
    smGraduatedStudents: 'Graduated',
    smRollNumber: 'Roll Number',
    smFullName: 'Student Name',
    smFatherName: "Father's Name",
    smEmail: 'Email Address',
    smPhone: 'Phone Number',
    smProgram: 'BS Program',
    smSemester: 'Semester',
    smBatch: 'Batch / Session',
    smCgpa: 'CGPA',
    smStatus: 'Standing',
    smPortalAccess: 'Portal Link',
    smActions: 'Actions',
    smStatusActive: 'Active',
    smStatusProbation: 'Probation',
    smStatusGraduated: 'Graduated',
    smStatusWithdrawn: 'Withdrawn',
    smStatusInactive: 'Inactive',
    smLinked: 'Linked',
    smInvitePending: 'Invited',
    smUnlinked: 'Not Linked',
    smLinkNow: 'Link Account',
    smInviteCheckbox: 'Pre-approve Student Portal Google sign-in for this email',
    smSaveStudent: 'Save Student',
    smCancel: 'Cancel',
    smDelete: 'Delete',
    smConfirmDelete: 'Confirm Delete',
    smBatchDeleteSelected: 'Delete Selected',
    smBatchDeleting: 'Deleting...',
    batchSelectAll: 'Select All',
    batchClearSelection: 'Clear Selection',
    batchSelectedCount: 'selected',
    batchDeleteConfirmPrompt: 'Permanently delete selected records?',
    batchDeleteSuccess: 'Selected records deleted successfully',
    smEmptyTitle: 'No student records found',
    smEmptyDesc: 'Add your first BS student to permanently store their roll number, program, semester, and academic standing in Firestore.',
    smNeedProgramNotice: 'At least one BS Program is required before registering students.',
    smSemesterPrefix: 'Sem',
    smNoRecordLinked: 'Your Google account is active, and no formal student roll record has been linked to this email yet.',
    smSelectProgramPlaceholder: 'Select BS Program...',
    smSelectSemesterPlaceholder: 'Select Semester...',
    smSelectProgramSemFirstHint: 'Select BS Program and Semester above first to unlock the remaining student details.',
    smEntryType: 'Student Type',
    smEntryNew: 'New Student (After Inter)',
    smEntryMigrated: 'Migrated Student',
    smPrevRecordType: 'Previous Record Type',
    smPrevTypeCgpa: 'Previous CGPA (4.00)',
    smPrevTypePercentage: 'Previous Percentage (%)',
    smPrevCgpaLabel: 'Previous College CGPA',
    smPrevPercentageLabel: 'Previous College Percentage (%)',
    smPrevCollegeLabel: 'Previous College (Optional)',
    smPrevCollegePlaceholder: 'e.g. Govt. Degree College',
    smMigratedScoreRequiredHint: 'Enter a valid previous college CGPA (0.00–4.00) or Percentage (0–100%) for the migrated student to continue.',
    tmTitle: 'Faculty & Teacher Management',
    tmSubtitle: 'Register, search, and maintain permanent faculty profiles, departments, and Teacher Portal links in Cloud Firestore.',
    tmAddTeacher: 'Add Teacher',
    tmEditTeacher: 'Edit Teacher',
    tmTeacherDetails: 'Faculty Profile',
    tmSearchPlaceholder: 'Search by employee code, name, email, or designation...',
    tmAllDepartments: 'All Departments',
    tmAllStatuses: 'All Statuses',
    tmTotalTeachers: 'Total Faculty',
    tmActiveTeachers: 'Active',
    tmOnLeaveTeachers: 'On Leave',
    tmInactiveTeachers: 'Inactive',
    tmEmployeeCode: 'Employee Code',
    tmFullName: 'Full Name',
    tmEmail: 'Email Address',
    tmDesignation: 'Designation',
    tmDepartment: 'Department',
    tmQualification: 'Qualification',
    tmStatus: 'Status',
    tmPortalAccess: 'Portal Link',
    tmActions: 'Actions',
    tmStatusActive: 'Active',
    tmStatusOnLeave: 'On Leave',
    tmStatusInactive: 'Inactive',
    tmInviteCheckbox: 'Pre-approve Teacher Portal Google sign-in for this email',
    tmSaveTeacher: 'Save Teacher',
    tmEmptyTitle: 'No faculty records found',
    tmEmptyDesc: 'Add your first faculty member to permanently store their employee code, designation, department, and portal access in Firestore.',
    tmNoRecordLinked: 'Your Google account is active, and no formal faculty record has been linked to this email yet.',
    tmEditQualification: 'Update Qualification',
    tmSelectDepartmentPlaceholder: 'Select Department...',
    tmSelectDesignationPlaceholder: 'Select Designation...',
    tmOtherCustomOption: 'Other (Type custom)...',
    tmCustomDepartmentPlaceholder: 'Type department name...',
    tmCustomDesignationPlaceholder: 'Type designation...',
    tmSelectDeptDesigFirstHint: 'Select Department and Designation above first to unlock the remaining teacher details.',
    tmBatchDefaultsHeading: 'Default Department, Designation & Status (Applied to Blank Cells)',
    tmBatchSelectDefaultsFirstHint: 'Select Department and Designation above first to unlock Excel/Word upload and paste. Filled columns in your Excel/Word file will override these defaults automatically.',
    pmTitle: 'BS Programs & Semesters',
    pmSubtitle: 'Configure 4-year Bachelor of Studies degree programs, credit hour totals, and academic semesters in Cloud Firestore.',
    pmTabPrograms: 'BS Programs',
    pmTabSemesters: 'Academic Semesters',
    pmAddProgram: 'Add BS Program',
    pmEditProgram: 'Edit BS Program',
    pmSaveProgram: 'Save Program',
    pmProgramCode: 'Program Code',
    pmProgramNameEn: 'Program Title (English)',
    pmProgramNameUr: 'Program Title (Urdu)',
    pmDepartment: 'Department',
    pmTotalSemesters: 'Total Semesters',
    pmTotalCredits: 'Total Credit Hours',
    pmProgramActive: 'Active',
    pmProgramInactive: 'Inactive',
    pmSearchPrograms: 'Search by program code, title, or department...',
    pmAddSemester: 'Add Semester',
    pmEditSemester: 'Edit Semester',
    pmSaveSemester: 'Save Semester',
    pmSemesterCode: 'Semester Code',
    pmSemesterTitleEn: 'Semester Title (English)',
    pmSemesterTitleUr: 'Semester Title (Urdu)',
    pmSemesterNumber: 'Semester No.',
    pmSemesterStatus: 'Status',
    pmStatusUpcoming: 'Upcoming',
    pmStatusActive: 'Active',
    pmStatusCompleted: 'Completed',
    pmStatusArchived: 'Archived',
    pmSearchSemesters: 'Search by semester code or title...',
    pmTotalProgramsKpi: 'Total BS Programs',
    pmActiveProgramsKpi: 'Active Programs',
    pmTotalSemestersKpi: 'Academic Semesters',
    pmActiveSemestersKpi: 'Active Semesters',
    pmEmptyProgramsTitle: 'No BS programs configured',
    pmEmptyProgramsDesc: 'Create a BS degree program (such as BS-CS or BS-ENG) or initialize the starter college structure.',
    pmEmptySemestersTitle: 'No academic semesters found',
    pmEmptySemestersDesc: 'Add your first academic semester to manage term schedules, enrollments, and exams.',
    pmCodeFormatHint: 'Use uppercase letters, numbers, and hyphens only (e.g. BS-CS).',
    subTitle: 'Subjects & Courses Management',
    subSubtitle: 'Define BS curriculum courses, credit hours, semester placement, and faculty instructors in Cloud Firestore.',
    subAddSubject: 'Add Subject',
    subEditSubject: 'Edit Subject',
    subSaveSubject: 'Save Subject',
    subCode: 'Course Code',
    subTitleEn: 'Course Title (English)',
    subTitleUr: 'Course Title (Urdu)',
    subProgram: 'BS Program',
    subSemester: 'Semester',
    subCreditHours: 'Credit Hours',
    subInstructor: 'Assigned Instructor',
    subUnassigned: 'Unassigned (TBA)',
    subStatus: 'Status',
    subActive: 'Active',
    subInactive: 'Inactive',
    subSearchPlaceholder: 'Search by course code, English/Urdu title, or instructor...',
    subTotalSubjects: 'Total Courses',
    subActiveSubjects: 'Active Courses',
    subAssignedCount: 'Instructor Assigned',
    subTotalCredits: 'Total Credit Hours',
    subEmptyTitle: 'No subjects or courses found',
    subEmptyDesc: 'Add your first BS course to map curriculum credit hours, semester level, and teaching faculty.',
    subNeedProgramNotice: 'At least one BS Program is required before adding courses.',
    subNoAssignedSubjectsDesc: 'No subjects have been assigned to your Teacher Portal account yet. Ask an administrator to assign courses to your linked account.',
    subTeacherLinkHint: 'Only teachers with a linked Google account UID appear as assignable instructors.',
    subSelectProgramSemesterFirstHint: 'Select BS Program and Semester above first to unlock the remaining course details.',
    subBatchDefaultsHeading: 'Default BS Program, Semester, Credits & Status (Applied to Blank Cells)',
    subBatchSelectDefaultsFirstHint: 'Select BS Program and Semester above first to unlock Excel/Word upload and paste. Filled columns in your Excel/Word file will override these defaults automatically.',
    admTitle: 'BS Admissions & Merit Management',
    admSubtitle: 'Review incoming BS admission applications, rank applicants by merit score, and enroll approved candidates into BS student records.',
    admAddApplication: 'New Application',
    admEditApplication: 'Edit Application',
    admSaveApplication: 'Save Application',
    admApplicantName: 'Applicant Name',
    admEmail: 'Email Address',
    admPhone: 'Phone Number',
    admProgram: 'Applied BS Program',
    admMeritScore: 'Merit Score (%)',
    admStatus: 'Application Status',
    admStatusSubmitted: 'Submitted',
    admStatusUnderReview: 'Under Review',
    admStatusApproved: 'Approved',
    admStatusRejected: 'Rejected',
    admStatusEnrolled: 'Enrolled',
    admSearchPlaceholder: 'Search by applicant name, email, or phone...',
    admTotalApplications: 'Total Applications',
    admUnderReviewCount: 'Pending / Review',
    admApprovedCount: 'Approved',
    admEnrolledCount: 'Enrolled',
    admEnrollBtn: 'Enroll Student',
    admEnrollTitle: 'Enroll Applicant as BS Student',
    admEnrollSubmit: 'Confirm Enrollment',
    admEmptyTitle: 'No admission applications found',
    admEmptyDesc: 'Record your first BS admission application to manage merit ranking, approval workflow, and student enrollment.',
    admNeedProgramNotice: 'At least one BS Program is required before recording admission applications.',
    admMeritHint: 'Enter merit percentage between 0 and 100 (applications sort highest merit first).',
    exmTitle: 'Examinations & Class Rosters',
    exmSubtitle: 'Schedule BS sessional, midterm, final, and practical examinations and manage subject-wise student class enrollments in Cloud Firestore.',
    exmTabExams: 'Exam Schedule',
    exmTabRosters: 'Class Lists & Enrollments',
    exmAddExam: 'Schedule Exam',
    exmEditExam: 'Edit Examination',
    exmSaveExam: 'Save Examination',
    exmSubject: 'Subject / Course',
    exmSemester: 'Academic Semester',
    exmType: 'Exam Type',
    exmTypeSessional: 'Sessional',
    exmTypeMidterm: 'Midterm',
    exmTypeFinal: 'Final Term',
    exmTypePractical: 'Practical / Lab',
    exmMaxMarks: 'Max Marks',
    exmExamDate: 'Exam Date',
    exmPublished: 'Published',
    exmDraft: 'Draft',
    exmPublishToggle: 'Publish exam schedule to Teachers & Students',
    exmTotalExamsKpi: 'Scheduled Exams',
    exmPublishedExamsKpi: 'Published Exams',
    exmTotalEnrollmentsKpi: 'Course Enrollments',
    exmActiveRostersKpi: 'Active Enrolled',
    exmEmptyTitle: 'No examinations scheduled',
    exmEmptyDesc: 'Schedule a sessional, midterm, final, or practical examination linked to a BS subject and semester.',
    exmNeedPrereqNotice: 'At least one Subject and one Academic Semester are required before scheduling exams or enrolling classes.',
    clsEnrollStudent: 'Enroll Student',
    clsBulkEnrollBtn: 'Bulk Enroll Class',
    clsBulkEnrollTitle: 'Bulk Enroll Students by Program & Semester',
    clsBulkEnrollDesc: 'Automatically enroll all matching active students of the selected subject’s BS Program and Semester.',
    clsStudent: 'Student',
    clsStatusEnrolled: 'Enrolled',
    clsStatusDropped: 'Dropped',
    clsStatusCompleted: 'Completed',
    clsEmptyTitle: 'No class enrollments found',
    clsEmptyDesc: 'Enroll BS students into courses and semesters so teachers can view class lists, mark attendance, and submit marks.',
    clsTeacherSubtitle: 'View official enrolled student rosters and upcoming examination schedules for your assigned courses.',
    clsNoRosterTeacherDesc: 'No students are enrolled in your assigned courses yet. Ask an administrator to enroll students in Class Lists & Enrollments.',
    clsTotalStudentsInRoster: 'Enrolled Students',
    clsScheduledExamsLabel: 'Course Exams',
    attTitle: 'Attendance Management',
    attAdminSubtitle: 'Mark daily class attendance across BS courses, review historical registers, and manage permanent attendance records in Cloud Firestore.',
    attTeacherSubtitle: 'Select an assigned course and session date to mark or update attendance for your enrolled class list.',
    attStudentSubtitle: 'Track your course-wise attendance percentage and verified session attendance log.',
    attSessionDate: 'Session Date',
    attMarkAllPresent: 'Mark All Present',
    attMarkAllAbsent: 'Mark All Absent',
    attSaveAttendance: 'Save Attendance',
    attSaving: 'Saving...',
    attSavedMsg: 'Attendance saved to Firestore.',
    attPresent: 'Present',
    attAbsent: 'Absent',
    attLate: 'Late',
    attExcused: 'Excused',
    attTotalMarked: 'Total Records',
    attPresentCount: 'Present',
    attAbsentCount: 'Absent',
    attLateExcusedCount: 'Late / Excused',
    attPercentage: 'Attendance %',
    attRosterHeading: 'Class Attendance Sheet',
    attHistoryHeading: 'Recorded Attendance Log',
    attNoSubjectsDesc: 'No active courses are available for marking attendance yet.',
    attNoStudentsDesc: 'No active enrolled students found in this course roster yet. Enroll students in Class Lists first.',
    attNoRecordsStudentDesc: 'No attendance sessions have been recorded for your account yet.',
    attAllDates: 'All Dates',
    attEligible: '75%+ Eligible',
    attShortage: 'Below 75%',
    attFilterProgram: 'BS Program / Discipline',
    attFilterSemester: 'Semester',
    attAllPrograms: 'All BS Programs',
    attAllSemesters: 'All Semesters',
    attAutoFoundEligible: 'Found active students for this discipline & semester. You can mark attendance directly or enroll them permanently.',
    attQuickEnrollBtn: 'Enroll Roster Formally',
    attEnrolling: 'Enrolling class...',
    attEnrolledSuccess: 'Class roster enrolled and synchronized successfully.',
    attEnrollGuidanceTitle: 'Student Course Enrollment Required',
    attEnrollGuidanceDesc: 'Students exist in the college database, but they have not been enrolled into this specific course roster yet.',
    attTotalStudentsInDb: 'Total Students in College Database',
    attEligibleReadyToEnroll: 'Matching Students Ready to Enroll',
    attOpenClassListsBtn: 'Open Examinations & Class Lists',
    attOpenStudentsBtn: 'Open Students Management',
    attMismatchSemNotice: 'Students in database belong to other semesters or programs. Verify student records or adjust course semester.',
    mrkTitle: 'Marks Entry & Result Submission',
    mrkAdminSubtitle: 'Enter or review examination marks, monitor faculty submissions, unlock revisions, and publish official BS results to students.',
    mrkTeacherSubtitle: 'Select a scheduled course exam to enter draft marks, auto-calculate BS grades, and lock final submissions.',
    mrkSubmissionSubtitle: 'Review entered class marks across scheduled examinations and submit finalized locked results to administration.',
    mrkStudentSubtitle: 'View your published BS examination scores, percentage, letter grades, and grade points.',
    mrkTabEntry: 'Marks Entry',
    mrkTabSubmission: 'Submission & Publishing',
    mrkSelectExam: 'Examination',
    mrkObtainedMarks: 'Obtained Marks',
    mrkGrade: 'Grade',
    mrkGradePoint: 'Grade Point',
    mrkPercentage: 'Percentage',
    mrkSaveDraft: 'Save Draft Marks',
    mrkSaving: 'Saving Marks...',
    mrkSavedMsg: 'Draft marks saved to Cloud Firestore.',
    mrkSubmitLock: 'Submit & Lock Results',
    mrkSubmitting: 'Submitting...',
    mrkSubmittedMsg: 'Results submitted and locked for review.',
    mrkPublishResults: 'Publish Results',
    mrkUnpublishResults: 'Unpublish',
    mrkUnlockMarks: 'Unlock for Revision',
    mrkPublishedMsg: 'Official examination results published to Student Portal.',
    mrkUnlockedMsg: 'Examination marks unlocked for faculty revision.',
    mrkTotalEntriesKpi: 'Marks Entered',
    mrkLockedCountKpi: 'Submitted / Locked',
    mrkPublishedCountKpi: 'Published',
    mrkClassAvgKpi: 'Class Average',
    mrkStateNotEntered: 'Pending',
    mrkStateDraft: 'Draft',
    mrkStateSubmittedLocked: 'Submitted (Locked)',
    mrkStatePublished: 'Published',
    mrkNoExamsDesc: 'No examinations have been scheduled yet. Create an examination in Examinations & Class Lists first.',
    mrkNoStudentsDesc: 'No enrolled students found for this exam course yet. Enroll students in Class Lists first.',
    mrkNoPublishedResultsDesc: 'No published examination results are available for your account yet.',
    mrkLockedBanner: 'Marks for this exam are locked after submission. Contact an administrator to unlock if revision is needed.',
    mrkLockWarning: 'Submitting locks marks from further teacher edits until an administrator unlocks or publishes them.',
    mrkStudentAvgGpa: 'Average Grade Point',
    mrkFilterProgram: 'BS Program / Discipline',
    mrkFilterSemester: 'Semester',
    mrkFilterSubject: 'Subject / Course',
    mrkAllPrograms: 'All BS Programs',
    mrkAllSemesters: 'All Semesters',
    mrkQuickCreateExam: 'Quick Schedule Exam',
    mrkCreateMidtermBtn: '+ Midterm (50 Marks)',
    mrkCreateFinalBtn: '+ Final Exam (100 Marks)',
    mrkCreateSessionalBtn: '+ Sessional (25 Marks)',
    mrkAutoFoundEligible: 'Active students detected for this course. Enter marks below, and roster will be saved permanently.',
    mrkQuickEnrollBtn: 'Enroll Students to Exam',
    mrkExamCreatedMsg: 'Examination created successfully. Marks sheet is now active.',
    cgpAdminTitle: 'Results & CGPA Calculation Engine',
    cgpAdminSubtitle: 'Compute credit-weighted Semester GPAs (SGPA) and Cumulative GPAs (CGPA), verify academic probation thresholds, and sync official CGPAs to BS student records.',
    cgpStudentTitle: 'CGPA & Academic Standing',
    cgpStudentSubtitle: 'Credit-weighted BS Cumulative GPA, semester-wise SGPA progression, and academic standing based on your published course results.',
    cgpPublishedOnlyScope: 'Published Results Only (Official)',
    cgpAllMarksScope: 'All Recorded Marks (Provisional)',
    cgpSyncAllBtn: 'Sync CGPAs to Student Records',
    cgpSyncing: 'Syncing...',
    cgpSyncedMsg: 'Calculated CGPAs and academic standings synced to Firestore student records.',
    cgpStudentsAssessedKpi: 'Students Assessed',
    cgpAvgCgpaKpi: 'Institutional Avg CGPA',
    cgpGoodStandingKpi: 'Good Standing',
    cgpProbationKpi: 'On Probation',
    cgpComputedCgpa: 'Computed CGPA',
    cgpStoredCgpa: 'Saved CGPA',
    cgpCreditsEarned: 'Credits (Earned / Att.)',
    cgpQualityPoints: 'Quality Points',
    cgpStanding: 'Academic Standing',
    cgpStandingGood: 'Good Standing',
    cgpStandingProbation: 'Probation',
    cgpStandingPending: 'Pending Grades',
    cgpSyncNeeded: 'Sync Pending',
    cgpInSync: 'Synced',
    cgpViewBreakdown: 'View Breakdown',
    cgpSemesterSgpTitle: 'Semester-Wise SGPA Progression',
    cgpCourseBreakdownTitle: 'Credit-Weighted Course Grade Breakdown',
    cgpSgpaLabel: 'SGPA',
    cgpEmptyLedgerDesc: 'No BS student records match the selected filters.',
    cgpEmptyStudentDesc: 'Your semester-wise SGPA and Cumulative CGPA will calculate automatically once examination marks are published.',
    trnAdminTitle: 'Official BS Academic Transcripts',
    trnAdminSubtitle: 'Generate, inspect, and print official bilingual BS degree transcripts with semester SGPA, cumulative CGPA, and HEC grading legend.',
    trnStudentTitle: 'Official Academic Transcript',
    trnStudentSubtitle: 'Preview and print your verified BS semester-by-semester academic transcript and cumulative GPA summary.',
    trnPrintBtn: 'Print / Save PDF',
    trnSelectStudent: 'Select BS Student',
    trnOfficialHeading: 'OFFICIAL ACADEMIC TRANSCRIPT (BACHELOR OF STUDIES)',
    trnProvisionalTag: 'PROVISIONAL PREVIEW (INCLUDES UNPUBLISHED MARKS)',
    trnIssueDate: 'Date of Issue',
    trnAttemptedCredits: 'Attempted Credit Hours',
    trnEarnedCredits: 'Earned Credit Hours',
    trnGradingLegend: 'Grading Scale (4.00): A (85%+) = 4.00 · A- (80-84%) = 3.70 · B+ (75-79%) = 3.30 · B (70-74%) = 3.00 · B- (65-69%) = 2.70 · C+ (60-64%) = 2.30 · C (55-59%) = 2.00 · C- (50-54%) = 1.70 · D (40-49%) = 1.00 · F (<40%) = 0.00',
    trnControllerSign: 'Controller of Examinations',
    trnPrincipalSign: 'Principal / Dean of Studies',
    trnNoStudentsDesc: 'No BS student records exist yet. Enroll students in Student Management first.',
    trnNoMarksDesc: 'No graded examination marks are available for this transcript scope yet.',
    repTitle: 'Institutional Reports & Analytics',
    repSubtitle: 'Executive college analytics covering BS program enrollment strength, 75% attendance compliance, grade distributions, and faculty teaching workload.',
    repExportCsv: 'Export CSV',
    repPrintReport: 'Print Report',
    repTabPrograms: 'Programs & Cohorts',
    repTabAttendance: 'Attendance Compliance',
    repTabResults: 'Grades & Probation',
    repTabAdmissionsFaculty: 'Faculty Workload',
    repKpiActiveStudents: 'Active BS Students',
    repKpiOverallAttendance: 'Overall Attendance Rate',
    repKpiAdmissionConversion: 'Admission Enrollment Rate',
    repAllCourses: 'All Courses',
    repShortageOnly: 'Below 75% Shortage Only',
    repSessionsMarked: 'Sessions Marked',
    repAttended: 'Attended',
    repCourseCount: 'Courses',
    repGradeDistribution: 'Published Examination Grade Distribution',
    repGradeCount: 'Assessments',
    repSharePct: 'Share %',
    repProbationRiskList: 'Students Below Passing CGPA Threshold',
    repAdmissionsFunnel: 'BS Admissions Merit & Conversion by Program',
    repFacultyWorkload: 'Faculty Course & Credit Hour Workload',
    repAvgMerit: 'Avg Merit %',
    repConversionRate: 'Enrolled %',
    repNoRecordsYet: 'No records available for this report yet.',
    tpDashboardHeading: 'Faculty Workspace & Profile',
    tpDashboardSubheading: 'Manage your assigned BS courses, daily attendance sheets, class rosters, and exam marks submission.',
    tpRefreshBtn: 'Refresh',
    tpQuickActions: 'Quick Actions',
    tpOpenClassList: 'Class List',
    tpTakeAttendance: 'Attendance',
    tpEnterMarks: 'Marks Entry',
    tpSubmitResults: 'Submit Results',
    tpCourseLoadHeading: 'Assigned BS Courses & Teaching Load',
    tpEnrolledCount: 'Enrolled',
    tpAttendanceSessions: 'Sessions Logged',
    tpSubmittedMarksKpi: 'Submitted / Locked Marks',
    tpExportRosterCsv: 'Export CSV',
    tpRosterPrintHeading: 'Official Course Class Roster',
    tpAdminPreviewOverviewHeading: 'Faculty Profile Preview',
    tpPreviewNotSignedInNote: 'This teacher has not signed in to the portal yet; subjects assigned to their record are shown below.',
    tpPreviewTeacherLabel: 'Admin Teacher Preview',
    tpPreviewAllTeachers: 'All Teachers (Combined)',
    ntcTitle: 'Institutional Notices & Circulars',
    ntcSubtitle: 'Publish bilingual English and Urdu announcements directly to Admin, Teacher, and Student portals.',
    ntcAddBtn: 'Publish Notice',
    ntcEditTitle: 'Edit Institutional Notice',
    ntcSaveBtn: 'Save Notice',
    ntcAudienceLabel: 'Target Audience',
    ntcAudienceAll: 'All Portals',
    ntcAudienceTeacher: 'Faculty Teachers',
    ntcAudienceStudent: 'BS Students',
    ntcAudienceAdmin: 'Administrators Only',
    ntcTitleEn: 'Notice Title (English)',
    ntcTitleUr: 'Notice Title (Urdu)',
    ntcBodyEn: 'Announcement Message (English)',
    ntcBodyUr: 'Announcement Message (Urdu)',
    ntcTotalKpi: 'Total Notices',
    ntcAllPortalsKpi: 'All Portals',
    ntcTeacherKpi: 'Teachers',
    ntcStudentKpi: 'Students',
    ntcSearchPlaceholder: 'Search notices by English or Urdu title and message...',
    ntcEmptyTitle: 'No notices published yet',
    ntcEmptyDesc: 'Publish academic circulars, examination dates, or holiday notices to broadcast across portals.',
    batchTabManual: 'Single / Manual Entry',
    batchTabBulk: 'Batch Import (Excel / Word)',
    batchImportBtn: 'Batch Import',
    batchUploadLabel: 'Upload Excel (.xlsx, .xls, .csv) or Word (.docx, .doc) File',
    batchUploadHint: 'All columns matching your template are auto-mapped; empty optional cells stay allowed.',
    batchDownloadExcel: 'Download Excel Template (.xlsx)',
    batchDownloadWord: 'Download Word Template (.doc)',
    batchPasteLabel: 'Or Copy & Paste Directly from Excel or Word',
    batchPastePlaceholder: 'Copy rows directly from Excel or a Word table and paste here (Ctrl+V / Cmd+V)...',
    batchParseBtn: 'Load Pasted Rows',
    batchDefaultsHeading: 'Default Program, Semester, Session & Standing (Applied to Blank Cells)',
    batchSelectDefaultsFirstHint: 'Select BS Program and Semester above first to unlock Excel/Word upload and paste. Filled columns in your Excel/Word file will override these defaults automatically.',
    batchPreviewHeading: 'Preview & Verify Rows Before Saving',
    batchImportAllBtn: 'Save Ready Records',
    batchImporting: 'Importing Records...',
    batchRemoveRow: 'Remove',
    batchClearAll: 'Clear Table',
    batchRowReady: 'Ready',
    batchRowDuplicate: 'Duplicate (Skipped)',
    batchRowInvalid: 'Missing Required',
    batchRequiredStudentHint: 'Roll Number and Student Name are required. All other fields (Father Name, Email, Phone, Batch, etc.) may be left blank.',
    batchRequiredTeacherHint: 'Employee Code and Full Name are required. All other fields (Email, Designation, Department, Qualification) may be left blank.',
    batchRequiredSubjectHint: 'Course Code and at least one Title (English or Urdu) are required. Instructors can be assigned now or reassigned anytime later.',
    batchNoValidRows: 'Add or upload at least one valid row containing the required fields before saving.',
    batchSuccessSummary: 'Batch import completed: saved new records and skipped existing duplicates.',
    subAssignTeacherInline: 'Quick Assign / Reassign Teacher',
    subReassignedToast: 'Instructor assignment updated across course, class rosters, and exams.',
    subTitleMutualHint: 'Either English or Urdu course title is sufficient; the other field may be left blank.',
    raDirectoryTitle: 'Auto-Synced Teachers & Students Directory',
    raDirectorySubtitle:
      'Every teacher and student added in Teacher Management or Student Management automatically appears here. Activate or mark any member Inactive to control portal access.',
    raKpiTotal: 'Synced Directory',
    raKpiTeachers: 'Teachers',
    raKpiStudents: 'Students',
    raKpiActiveInactive: 'Active / Inactive',
    raSearchPlaceholder: 'Search by code, roll no, name, email, or department...',
    raFilterAll: 'All',
    raFilterTeachers: 'Teachers',
    raFilterStudents: 'Students',
    raStatusAll: 'All Access States',
    raStatusActiveOnly: 'Active Only',
    raStatusInactiveOnly: 'Inactive Only',
    raEmptyTitle: 'No matching teacher or student records',
    raEmptyDesc: 'Add teachers in Teacher Management or students in Student Management and they will appear here automatically.',
    raColCode: 'Code / Roll No',
    raColNameEmail: 'Name & Email',
    raColRole: 'Portal Role',
    raColDeptProgram: 'Department / Program',
    raColAccessStatus: 'Access Status',
    raAccessInactive: 'Inactive (Blocked)',
    raAccessSignedIn: 'Active · Signed In',
    raAccessInvited: 'Active · Invited',
    raAccessNotInvited: 'Active · Not Invited',
    raAccessNoEmail: 'No Email',
    raEnableLoginBtn: 'Enable Login',
    raActivateBtn: 'Activate',
    raDeactivateBtn: 'Make Inactive',
    raMarkedInactiveMsg: 'Marked Inactive across academic record, portal account, and invite.',
    raMarkedActiveMsg: 'Activated across academic record, portal account, and invite.',
    raTabTeachers: 'Teachers',
    raTabStudents: 'Students',
    raActiveCount: 'Active',
    raInactiveCount: 'Inactive',
    raTeachersEmptyDesc: 'Add teachers in Teacher Management and they will appear here automatically.',
    raStudentsEmptyDesc: 'Add students in Student Management and they will appear here automatically.',
  },
  ur: {
    brandName: 'القلم بی ایس کالج',
    brandSubtitle: 'بیچلر آف اسٹڈیز مینجمنٹ پورٹل',
    signInTitle: 'تعلیمی و انتظامی کالج پورٹل',
    signInSubtitle:
      'اپنے ادارہ جاتی گوگل اکاؤنٹ سے سائن ان کریں۔ ایڈمن، استاد اور طالب علم کے اختیارات فائربیس آتھنٹیکیشن اور کلاؤڈ فائرسٹور قواعد کے ذریعے محفوظ ہیں۔',
    signInWithGoogle: 'گوگل کے ذریعے سائن ان کریں',
    signingIn: 'اکاؤنٹ کی تصدیق ہو رہی ہے...',
    authNotice:
      'ایڈمن کے دعوت نامے کے بغیر نئے صارفین کو کردار تفویض ہونے تک زیرِ التواء رکھا جاتا ہے۔',
    languageLabel: 'زبان',
    english: 'English',
    urdu: 'اردو',
    signOut: 'سائن آؤٹ',
    installApp: 'ایپ انسٹال کریں',
    installOnIOS: 'آئی فون پر انسٹال کریں',
    iosGuideTitle: 'آئی فون / آئی پیڈ پر انسٹال کریں',
    iosGuideStep1: '1. سفاری ٹول بار میں شیئر (Share) بٹن دبائیں۔',
    iosGuideStep2: '2. نیچے اسکرول کریں اور Add to Home Screen منتخب کریں۔',
    close: 'بند کریں',
    offlineBanner: 'آف لائن موڈ — محفوظ شدہ ڈیٹا دکھایا جا رہا ہے۔',
    pendingTitle: 'اکاؤنٹ منظوری کا منتظر ہے',
    pendingDesc:
      'آپ کے گوگل اکاؤنٹ کی تصدیق ہو چکی ہے، لیکن پورٹل میں داخلے سے پہلے ایڈمن کی جانب سے آپ کا کردار (ایڈمن، استاد یا طالب علم) مقرر کرنا ضروری ہے۔',
    suspendedTitle: 'اکاؤنٹ تک رسائی معطل ہے',
    suspendedDesc:
      'آپ کا پورٹل اکاؤنٹ اس وقت معطل ہے۔ براہ کرم کالج رجسٹرار یا ایڈمنسٹریٹر سے رابطہ کریں۔',
    refreshAccess: 'رسائی کی صورتحال تازہ کریں',
    roleAdmin: 'ایڈمنسٹریٹر',
    roleTeacher: 'استاد / فیکلٹی',
    roleStudent: 'بی ایس طالب علم',
    rolePending: 'منظوری کا منتظر',
    statusActive: 'فعال',
    statusPending: 'زیرِ التواء',
    statusSuspended: 'معطل',
    portalAdminTitle: 'ایڈمن پورٹل',
    portalTeacherTitle: 'ٹیچر پورٹل',
    portalStudentTitle: 'اسٹوڈنٹ پورٹل',
    previewBannerAdmin: 'ایڈمنسٹریٹر لے آؤٹ پیش نظارہ — اختیارات آپ کے ایڈمن سیشن تک محدود ہیں۔',
    returnToAdmin: 'ایڈمن پر واپس جائیں',
    previewAs: 'پورٹل پیش نظارہ:',
    stage1Badge: 'مرحلہ 1 بنیاد فعال',
    stage1Title: 'سسٹم آرکیٹیکچر، فائرسٹور سیکیورٹی اور دو لسانی پورٹلز',
    stage1Summary:
      'فائربیس آتھنٹیکیشن، محفوظ کلاؤڈ فائرسٹور قواعد، نوڈ جے ایس ٹوکن تصدیق، پی ڈبلیو اے سپورٹ اور تینوں پورٹل ڈیش بورڈز تیار ہیں۔',
    initCollegeBtn: 'ابتدائی بی ایس پروگرام اور ترتیبات شامل کریں',
    initCollegeDone: 'ابتدائی بی ایس ڈھانچہ فائرسٹور میں محفوظ ہو گیا۔',
    initializing: 'محفوظ کیا جا رہا ہے...',
    navDashboard: 'ڈیش بورڈ',
    navStudents: 'طلباء کا انتظام',
    navTeachers: 'اساتذہ کا انتظام',
    navPrograms: 'بی ایس پروگرام اور سمسٹرز',
    navSubjects: 'مضامین اور کورسز',
    navAdmissions: 'داخلے',
    navExams: 'امتحانات',
    navResults: 'نتائج اور سی جی پی اے',
    navTranscripts: 'ٹرانسکرپٹ',
    navAttendance: 'حاضری',
    navReports: 'رپورٹس',
    navAccessRoles: 'صارفین اور اختیارات',
    navCollegeSettings: 'کالج کی ترتیبات',
    navTeacherProfile: 'استاد کا پروفائل',
    navAssignedSubjects: 'تفویض کردہ مضامین',
    navClassLists: 'کلاس فہرستیں',
    navTeacherAttendance: 'حاضری کا اندراج',
    navMarksEntry: 'نمبروں کا اندراج',
    navResultSubmission: 'نتائج جمع کرانا',
    navStudentProfile: 'طالب علم کا پروفائل',
    navSemesterResults: 'سمسٹر کے نتائج',
    navCgpa: 'سی جی پی اے خلاصہ',
    navStudentAttendance: 'حاضری ریکارڈ',
    navStudentTranscript: 'تعلیمی ٹرانسکرپٹ',
    navNotifications: 'اطلاعات',
    kpiTotalUsers: 'رجسٹرڈ اکاؤنٹس',
    kpiBsPrograms: 'بی ایس پروگرام',
    kpiEnrolledStudents: 'بی ایس طلباء',
    kpiFacultyMembers: 'اساتذہ کرام',
    kpiAdmissions: 'داخلے',
    kpiScheduledExams: 'طے شدہ امتحانات',
    activeProgramsHeading: 'فعال بی ایس پروگرامز',
    activeSemestersHeading: 'تعلیمی سمسٹرز',
    notificationsHeading: 'ادارہ جاتی اطلاعات',
    emptyPrograms:
      'فائرسٹور میں ابھی کوئی بی ایس پروگرام موجود نہیں۔ کالج کا ابتدائی ڈھانچہ بنانے کے لیے اوپر دیا گیا بٹن دبائیں۔',
    emptyNotifications: 'اس پورٹل کے لیے ابھی کوئی اطلاع موجود نہیں۔',
    stageModuleTitle: 'اگلے مرحلے کے لیے شیڈول',
    stageModuleDesc:
      'اس ماڈیول کا لے آؤٹ، فائرسٹور ڈیٹا بیس اسکیما اور سیکیورٹی قواعد مرحلہ 1 میں تیار کر دیے گئے ہیں۔ مرحلہ 1 کی جانچ کے بعد اگلے مرحلے میں اس کے مکمل افعال شامل کیے جائیں گے۔',
    plannedStage2: 'مرحلہ 2: بی ایس پروگرام، سمسٹرز، مضامین، طلباء اور اساتذہ کا انتظام',
    plannedStage3: 'مرحلہ 3: کلاس فہرستیں، حاضری، امتحانات، نمبروں کا اندراج اور نتائج',
    plannedStage4: 'مرحلہ 4: سرکاری سی جی پی اے، پرنٹ ایبل ٹرانسکرپٹ اور رپورٹس',
    inviteFormTitle: 'ای میل کے ذریعے صارف کا کردار پہلے سے منظور کریں',
    inviteEmailLabel: 'گوگل اکاؤنٹ ای میل',
    inviteNameLabel: 'مکمل نام',
    inviteRoleLabel: 'مقررہ پورٹل کردار',
    inviteDeptLabel: 'شعبہ (اختیاری)',
    sendInviteBtn: 'دعوت نامہ بنائیں',
    registeredUsersTitle: 'رجسٹرڈ پورٹل صارفین',
    pendingInvitesTitle: 'کردار کے دعوت نامے',
    revokeBtn: 'منسوخ کریں',
    restoreTeacherBtn: 'بطور استاد بحال کریں',
    activateTeacherBtn: 'بطور استاد فعال کریں',
    awaitingSignInHint: 'گوگل سائن ان کا انتظار',
    inviteStatusLegend: 'Pending = گوگل سائن ان کا انتظار · Claimed = اکاؤنٹ فعال ہو چکا · Revoked = منسوخ شدہ (دوبارہ اجازت کے لیے بطور استاد بحال کریں دبائیں)',
    saveRoleBtn: 'تبدیل کریں',
    collegeSettingsTitle: 'کالج اور تعلیمی سیشن کی ترتیبات',
    collegeNameEnLabel: 'کالج کا نام (انگریزی)',
    collegeNameUrLabel: 'کالج کا نام (اردو)',
    cityEnLabel: 'شہر (انگریزی)',
    cityUrLabel: 'شہر (اردو)',
    sessionLabel: 'موجودہ تعلیمی سیشن',
    passingGpaLabel: 'کم از کم پاسنگ جی پی اے',
    saveSettingsBtn: 'ترتیبات محفوظ کریں',
    savedConfirmation: 'فائرسٹور میں محفوظ ہو گیا۔',
    architectureCardTitle: 'سسٹم آرکیٹیکچر اور تصدیق',
    backendVerifiedLabel: 'نوڈ جے ایس سرور ٹوکن تصدیق شدہ',
    backendCheckingLabel: 'سرور سیشن کی جانچ ہو رہی ہے...',
    firestoreConnectedLabel: 'کلاؤڈ فائرسٹور منسلک ہے',
    smTitle: 'بی ایس طلباء کا انتظام',
    smSubtitle: 'کلاؤڈ فائرسٹور میں بیچلر آف اسٹڈیز کے طلباء کا مستقل ریکارڈ شامل، تلاش اور اپ ڈیٹ کریں۔',
    smAddStudent: 'نیا طالب علم شامل کریں',
    smEditStudent: 'طالب علم کی معلومات تبدیل کریں',
    smStudentDetails: 'طالب علم کا تعلیمی پروفائل',
    smSearchPlaceholder: 'رول نمبر، نام، ولدیت یا ای میل سے تلاش کریں...',
    smAllPrograms: 'تمام پروگرام',
    smAllSemesters: 'تمام سمسٹر',
    smAllStatuses: 'تمام حیثیتیں',
    smTotalStudents: 'کل طلباء',
    smActiveStudents: 'فعال',
    smProbationStudents: 'پروبیشن',
    smGraduatedStudents: 'فارغ التحصیل',
    smRollNumber: 'رول نمبر',
    smFullName: 'طالب علم کا نام',
    smFatherName: 'والد کا نام',
    smEmail: 'ای میل ایڈریس',
    smPhone: 'فون نمبر',
    smProgram: 'بی ایس پروگرام',
    smSemester: 'سمسٹر',
    smBatch: 'بیچ / سیشن',
    smCgpa: 'سی جی پی اے',
    smStatus: 'تعلیمی حیثیت',
    smPortalAccess: 'پورٹل لنک',
    smActions: 'اعمال',
    smStatusActive: 'فعال',
    smStatusProbation: 'پروبیشن',
    smStatusGraduated: 'فارغ التحصیل',
    smStatusWithdrawn: 'خارج شدہ',
    smStatusInactive: 'غیر فعال',
    smLinked: 'منسلک',
    smInvitePending: 'مدعو',
    smUnlinked: 'غیر منسلک',
    smLinkNow: 'اکاؤنٹ منسلک کریں',
    smInviteCheckbox: 'اس ای میل کے لیے اسٹوڈنٹ پورٹل لاگ ان کی پیشگی منظوری دیں',
    smSaveStudent: 'ریکارڈ محفوظ کریں',
    smCancel: 'منسوخ کریں',
    smDelete: 'حذف کریں',
    smConfirmDelete: 'حذف کی تصدیق',
    smBatchDeleteSelected: 'منتخب کردہ حذف کریں',
    smBatchDeleting: 'حذف ہو رہا ہے...',
    batchSelectAll: 'سب منتخب کریں',
    batchClearSelection: 'انتخاب ختم کریں',
    batchSelectedCount: 'منتخب شدہ',
    batchDeleteConfirmPrompt: 'کیا آپ منتخب کردہ ریکارڈز مستقل طور پر حذف کرنا چاہتے ہیں؟',
    batchDeleteSuccess: 'منتخب کردہ ریکارڈز کامیابی سے حذف ہو گئے',
    smEmptyTitle: 'کوئی طالب علم ریکارڈ موجود نہیں',
    smEmptyDesc: 'فائرسٹور میں رول نمبر، پروگرام، سمسٹر اور تعلیمی حیثیت محفوظ کرنے کے لیے پہلا بی ایس طالب علم شامل کریں۔',
    smNeedProgramNotice: 'طلباء کے اندراج سے پہلے کم از کم ایک بی ایس پروگرام کا ہونا ضروری ہے۔',
    smSemesterPrefix: 'سمسٹر',
    smNoRecordLinked: 'آپ کا گوگل اکاؤنٹ فعال ہے، تاہم ابھی اس ای میل سے کوئی باضابطہ رول نمبر ریکارڈ منسلک نہیں ہے۔',
    smSelectProgramPlaceholder: 'بی ایس پروگرام منتخب کریں...',
    smSelectSemesterPlaceholder: 'سمسٹر منتخب کریں...',
    smSelectProgramSemFirstHint: 'باقی تمام تفصیلات کھولنے کے لیے پہلے اوپر بی ایس پروگرام اور سمسٹر منتخب کریں۔',
    smEntryType: 'طالب علم کی نوعیت',
    smEntryNew: 'نیا طالب علم (انٹر کے بعد)',
    smEntryMigrated: 'مائگریٹڈ طالب علم',
    smPrevRecordType: 'سابقہ ریکارڈ کی قسم',
    smPrevTypeCgpa: 'سابقہ سی جی پی اے (4.00)',
    smPrevTypePercentage: 'سابقہ فیصد (%)',
    smPrevCgpaLabel: 'سابقہ کالج کا سی جی پی اے',
    smPrevPercentageLabel: 'سابقہ کالج کی فیصد (%)',
    smPrevCollegeLabel: 'سابقہ کالج کا نام (اختیاری)',
    smPrevCollegePlaceholder: 'مثلاً گورنمنٹ ڈگری کالج',
    smMigratedScoreRequiredHint: 'آگے بڑھنے کے لیے مائگریٹڈ طالب علم کا سابقہ سی جی پی اے (0 تا 4.00) یا فیصد (0 تا 100) درج کرنا لازمی ہے۔',
    tmTitle: 'اساتذہ اور فیکلٹی کا انتظام',
    tmSubtitle: 'کلاؤڈ فائرسٹور میں اساتذہ کرام کے مستقل پروفائلز، شعبہ جات اور ٹیچر پورٹل لنکس شامل، تلاش اور اپ ڈیٹ کریں۔',
    tmAddTeacher: 'نیا استاد شامل کریں',
    tmEditTeacher: 'استاد کی معلومات تبدیل کریں',
    tmTeacherDetails: 'استاد کا تعلیمی پروفائل',
    tmSearchPlaceholder: 'ایمپلائی کوڈ، نام، ای میل یا عہدے سے تلاش کریں...',
    tmAllDepartments: 'تمام شعبہ جات',
    tmAllStatuses: 'تمام حیثیتیں',
    tmTotalTeachers: 'کل اساتذہ',
    tmActiveTeachers: 'فعال',
    tmOnLeaveTeachers: 'رخصت پر',
    tmInactiveTeachers: 'غیر فعال',
    tmEmployeeCode: 'ایمپلائی کوڈ',
    tmFullName: 'مکمل نام',
    tmEmail: 'ای میل ایڈریس',
    tmDesignation: 'عہدہ',
    tmDepartment: 'شعبہ',
    tmQualification: 'تعلیمی قابلیت',
    tmStatus: 'حیثیت',
    tmPortalAccess: 'پورٹل لنک',
    tmActions: 'اعمال',
    tmStatusActive: 'فعال',
    tmStatusOnLeave: 'رخصت پر',
    tmStatusInactive: 'غیر فعال',
    tmInviteCheckbox: 'اس ای میل کے لیے ٹیچر پورٹل لاگ ان کی پیشگی منظوری دیں',
    tmSaveTeacher: 'ریکارڈ محفوظ کریں',
    tmEmptyTitle: 'کوئی استاد ریکارڈ موجود نہیں',
    tmEmptyDesc: 'فائرسٹور میں ایمپلائی کوڈ، عہدہ، شعبہ اور پورٹل رسائی محفوظ کرنے کے لیے پہلا استاد شامل کریں۔',
    tmNoRecordLinked: 'آپ کا گوگل اکاؤنٹ فعال ہے، تاہم ابھی اس ای میل سے کوئی باضابطہ استاد ریکارڈ منسلک نہیں ہے۔',
    tmEditQualification: 'تعلیمی قابلیت اپ ڈیٹ کریں',
    tmSelectDepartmentPlaceholder: 'شعبہ منتخب کریں...',
    tmSelectDesignationPlaceholder: 'عہدہ منتخب کریں...',
    tmOtherCustomOption: 'دیگر (خود لکھیں)...',
    tmCustomDepartmentPlaceholder: 'شعبہ کا نام لکھیں...',
    tmCustomDesignationPlaceholder: 'عہدہ لکھیں...',
    tmSelectDeptDesigFirstHint: 'باقی تمام تفصیلات کھولنے کے لیے پہلے اوپر شعبہ اور عہدہ منتخب کریں۔',
    tmBatchDefaultsHeading: 'شعبہ، عہدہ اور حیثیت کی ابتدائی ترجیحات (خالی خانوں کے لیے)',
    tmBatchSelectDefaultsFirstHint: 'ایکسل یا ورڈ اپ لوڈ اور پیسٹ کھولنے کے لیے پہلے اوپر شعبہ اور عہدہ منتخب کریں۔ اگر آپ کی فائل میں یہ کالم پہلے سے بھرے ہوں تو فائل والا ڈیٹا خودکار طور پر لاگو ہو جائے گا۔',
    pmTitle: 'بی ایس پروگرام اور سمسٹرز',
    pmSubtitle: 'کلاؤڈ فائرسٹور میں چار سالہ بی ایس ڈگری پروگرام، کریڈٹ آورز اور تعلیمی سمسٹرز ترتیب دیں۔',
    pmTabPrograms: 'بی ایس پروگرامز',
    pmTabSemesters: 'تعلیمی سمسٹرز',
    pmAddProgram: 'نیا بی ایس پروگرام شامل کریں',
    pmEditProgram: 'بی ایس پروگرام میں ترمیم کریں',
    pmSaveProgram: 'پروگرام محفوظ کریں',
    pmProgramCode: 'پروگرام کوڈ',
    pmProgramNameEn: 'پروگرام کا نام (انگریزی)',
    pmProgramNameUr: 'پروگرام کا نام (اردو)',
    pmDepartment: 'شعبہ',
    pmTotalSemesters: 'کل سمسٹرز',
    pmTotalCredits: 'کل کریڈٹ آورز',
    pmProgramActive: 'فعال',
    pmProgramInactive: 'غیر فعال',
    pmSearchPrograms: 'پروگرام کوڈ، نام یا شعبہ سے تلاش کریں...',
    pmAddSemester: 'نیا سمسٹر شامل کریں',
    pmEditSemester: 'سمسٹر میں ترمیم کریں',
    pmSaveSemester: 'سمسٹر محفوظ کریں',
    pmSemesterCode: 'سمسٹر کوڈ',
    pmSemesterTitleEn: 'سمسٹر کا عنوان (انگریزی)',
    pmSemesterTitleUr: 'سمسٹر کا عنوان (اردو)',
    pmSemesterNumber: 'سمسٹر نمبر',
    pmSemesterStatus: 'حیثیت',
    pmStatusUpcoming: 'آنے والا',
    pmStatusActive: 'فعال',
    pmStatusCompleted: 'مکمل شدہ',
    pmStatusArchived: 'محفوظ شدہ',
    pmSearchSemesters: 'سمسٹر کوڈ یا عنوان سے تلاش کریں...',
    pmTotalProgramsKpi: 'کل بی ایس پروگرام',
    pmActiveProgramsKpi: 'فعال پروگرام',
    pmTotalSemestersKpi: 'تعلیمی سمسٹرز',
    pmActiveSemestersKpi: 'فعال سمسٹرز',
    pmEmptyProgramsTitle: 'کوئی بی ایس پروگرام موجود نہیں',
    pmEmptyProgramsDesc: 'نیا بی ایس ڈگری پروگرام (مثلاً BS-CS) شامل کریں یا کالج کا ابتدائی ڈھانچہ ترتیب دیں۔',
    pmEmptySemestersTitle: 'کوئی تعلیمی سمسٹر موجود نہیں',
    pmEmptySemestersDesc: 'سمسٹر شیڈول، داخلوں اور امتحانات کے انتظام کے لیے پہلا تعلیمی سمسٹر شامل کریں۔',
    pmCodeFormatHint: 'صرف بڑے انگریزی حروف، اعداد اور ہائفن استعمال کریں (مثلاً BS-CS)۔',
    subTitle: 'مضامین اور کورسز کا انتظام',
    subSubtitle: 'کلاؤڈ فائرسٹور میں بی ایس کورسز، کریڈٹ آورز، سمسٹر کی ترتیب اور اساتذہ کی تفویض منظم کریں۔',
    subAddSubject: 'نیا مضمون شامل کریں',
    subEditSubject: 'مضمون میں ترمیم کریں',
    subSaveSubject: 'مضمون محفوظ کریں',
    subCode: 'کورس کوڈ',
    subTitleEn: 'کورس کا نام (انگریزی)',
    subTitleUr: 'کورس کا نام (اردو)',
    subProgram: 'بی ایس پروگرام',
    subSemester: 'سمسٹر',
    subCreditHours: 'کریڈٹ آورز',
    subInstructor: 'مقررہ استاد',
    subUnassigned: 'غیر تفویض شدہ',
    subStatus: 'حیثیت',
    subActive: 'فعال',
    subInactive: 'غیر فعال',
    subSearchPlaceholder: 'کورس کوڈ، انگریزی یا اردو نام یا استاد سے تلاش کریں...',
    subTotalSubjects: 'کل کورسز',
    subActiveSubjects: 'فعال کورسز',
    subAssignedCount: 'استاد تفویض شدہ',
    subTotalCredits: 'کل کریڈٹ آورز',
    subEmptyTitle: 'کوئی مضمون یا کورس موجود نہیں',
    subEmptyDesc: 'نصاب کے کریڈٹ آورز، سمسٹر اور استاد کی تفویض محفوظ کرنے کے لیے پہلا بی ایس کورس شامل کریں۔',
    subNeedProgramNotice: 'کورس شامل کرنے سے پہلے کم از کم ایک بی ایس پروگرام کا ہونا ضروری ہے۔',
    subNoAssignedSubjectsDesc: 'آپ کے ٹیچر پورٹل اکاؤنٹ کو ابھی کوئی مضمون تفویض نہیں کیا گیا۔ ایڈمن سے اپنے منسلک اکاؤنٹ پر کورس تفویض کرنے کی درخواست کریں۔',
    subTeacherLinkHint: 'صرف لنک شدہ گوگل اکاؤنٹ یو آئی ڈی رکھنے والے اساتذہ بطور استاد منتخب کیے جا سکتے ہیں۔',
    subSelectProgramSemesterFirstHint: 'باقی کورس تفصیلات کھولنے کے لیے پہلے اوپر بی ایس پروگرام اور سمسٹر منتخب کریں۔',
    subBatchDefaultsHeading: 'بی ایس پروگرام، سمسٹر، کریڈٹ آورز اور حیثیت کی ابتدائی ترجیحات (خالی خانوں کے لیے)',
    subBatchSelectDefaultsFirstHint: 'ایکسل یا ورڈ اپ لوڈ اور پیسٹ کھولنے کے لیے پہلے اوپر بی ایس پروگرام اور سمسٹر منتخب کریں۔ اگر آپ کی فائل میں یہ کالم پہلے سے بھرے ہوں تو فائل والا ڈیٹا خودکار طور پر لاگو ہو جائے گا۔',
    admTitle: 'بی ایس داخلے اور میرٹ کا انتظام',
    admSubtitle: 'نئے بی ایس داخلہ فارمز کا جائزہ لیں، میرٹ اسکور کے مطابق درجہ بندی کریں اور منظور شدہ امیدواروں کو باقاعدہ طالب علم ریکارڈ میں داخل کریں۔',
    admAddApplication: 'نئی درخواست شامل کریں',
    admEditApplication: 'درخواست میں ترمیم کریں',
    admSaveApplication: 'درخواست محفوظ کریں',
    admApplicantName: 'امیدوار کا نام',
    admEmail: 'ای میل ایڈریس',
    admPhone: 'فون نمبر',
    admProgram: 'مطلوبہ بی ایس پروگرام',
    admMeritScore: 'میرٹ اسکور (%)',
    admStatus: 'درخواست کی حیثیت',
    admStatusSubmitted: 'جمع شدہ',
    admStatusUnderReview: 'زیرِ غور',
    admStatusApproved: 'منظور شدہ',
    admStatusRejected: 'مسترد',
    admStatusEnrolled: 'داخلہ مکمل',
    admSearchPlaceholder: 'امیدوار کے نام، ای میل یا فون سے تلاش کریں...',
    admTotalApplications: 'کل درخواستیں',
    admUnderReviewCount: 'زیرِ غور / جمع شدہ',
    admApprovedCount: 'منظور شدہ',
    admEnrolledCount: 'داخلہ مکمل',
    admEnrollBtn: 'طالب علم داخل کریں',
    admEnrollTitle: 'امیدوار کو بی ایس طالب علم کے طور پر داخل کریں',
    admEnrollSubmit: 'داخلے کی تصدیق کریں',
    admEmptyTitle: 'کوئی داخلہ درخواست موجود نہیں',
    admEmptyDesc: 'میرٹ لسٹ، منظوری اور طالب علم کے باقاعدہ اندراج کے لیے پہلی بی ایس داخلہ درخواست شامل کریں۔',
    admNeedProgramNotice: 'داخلہ درخواست درج کرنے سے پہلے کم از کم ایک بی ایس پروگرام کا ہونا ضروری ہے۔',
    admMeritHint: '0 سے 100 کے درمیان میرٹ فیصد درج کریں (زیادہ میرٹ والی درخواستیں اوپر آئیں گی)۔',
    exmTitle: 'امتحانات اور کلاس فہرستیں',
    exmSubtitle: 'کلاؤڈ فائرسٹور میں سیشنل، مڈٹرم، فائنل اور پریکٹیکل امتحانات کا شیڈول ترتیب دیں اور طلباء کی کورس انرولمنٹ منظم کریں۔',
    exmTabExams: 'امتحانی شیڈول',
    exmTabRosters: 'کلاس فہرستیں اور انرولمنٹ',
    exmAddExam: 'نیا امتحان شیڈول کریں',
    exmEditExam: 'امتحان میں ترمیم کریں',
    exmSaveExam: 'امتحان محفوظ کریں',
    exmSubject: 'مضمون / کورس',
    exmSemester: 'تعلیمی سمسٹر',
    exmType: 'امتحان کی قسم',
    exmTypeSessional: 'سیشنل',
    exmTypeMidterm: 'مڈٹرم',
    exmTypeFinal: 'فائنل ٹرم',
    exmTypePractical: 'پریکٹیکل / لیب',
    exmMaxMarks: 'کل نمبر',
    exmExamDate: 'امتحان کی تاریخ',
    exmPublished: 'شائع شدہ',
    exmDraft: 'مسودہ',
    exmPublishToggle: 'امتحانی شیڈول اساتذہ اور طلباء کے لیے شائع کریں',
    exmTotalExamsKpi: 'کل امتحانات',
    exmPublishedExamsKpi: 'شائع شدہ امتحانات',
    exmTotalEnrollmentsKpi: 'کورس انرولمنٹس',
    exmActiveRostersKpi: 'فعال طلباء',
    exmEmptyTitle: 'کوئی امتحان شیڈول نہیں ہے',
    exmEmptyDesc: 'کسی بی ایس مضمون اور سمسٹر کے لیے سیشنل، مڈٹرم، فائنل یا پریکٹیکل امتحان شیڈول کریں۔',
    exmNeedPrereqNotice: 'امتحانات یا کلاس انرولمنٹ سے پہلے کم از کم ایک مضمون اور ایک سمسٹر کا ہونا ضروری ہے۔',
    clsEnrollStudent: 'طالب علم داخل کریں',
    clsBulkEnrollBtn: 'مکمل کلاس داخل کریں',
    clsBulkEnrollTitle: 'پروگرام اور سمسٹر کے مطابق طلباء کی اجتماعی انرولمنٹ',
    clsBulkEnrollDesc: 'منتخب کورس کے بی ایس پروگرام اور سمسٹر کے تمام فعال طلباء کو خودکار طور پر کلاس میں شامل کریں۔',
    clsStudent: 'طالب علم',
    clsStatusEnrolled: 'شاملِ کلاس',
    clsStatusDropped: 'خارج شدہ',
    clsStatusCompleted: 'مکمل شدہ',
    clsEmptyTitle: 'کوئی کلاس انرولمنٹ موجود نہیں',
    clsEmptyDesc: 'طلباء کو مضامین اور سمسٹرز میں شامل کریں تاکہ اساتذہ کلاس فہرستیں، حاضری اور نمبر درج کر سکیں۔',
    clsTeacherSubtitle: 'اپنے تفویض کردہ کورسز میں شامل طلباء کی سرکاری فہرستیں اور امتحانی شیڈول دیکھیں۔',
    clsNoRosterTeacherDesc: 'آپ کے تفویض کردہ کورسز میں ابھی کوئی طالب علم شامل نہیں ہے۔ ایڈمن سے کلاس فہرستوں میں طلباء شامل کرنے کی درخواست کریں۔',
    clsTotalStudentsInRoster: 'شامل طلباء',
    clsScheduledExamsLabel: 'کورس امتحانات',
    attTitle: 'حاضری کا انتظام',
    attAdminSubtitle: 'کلاؤڈ فائرسٹور میں تمام بی ایس کورسز کی روزانہ حاضری درج کریں، رجسٹر دیکھیں اور ریکارڈ منظم کریں۔',
    attTeacherSubtitle: 'تفویض کردہ کورس اور کلاس کی تاریخ منتخب کر کے طلباء کی حاضری درج یا اپ ڈیٹ کریں۔',
    attStudentSubtitle: 'ہر کورس کے مطابق اپنی حاضری کا تناسب اور تصدیق شدہ روزانہ ریکارڈ دیکھیں۔',
    attSessionDate: 'کلاس کی تاریخ',
    attMarkAllPresent: 'سب کو حاضر کریں',
    attMarkAllAbsent: 'سب کو غیر حاضر کریں',
    attSaveAttendance: 'حاضری محفوظ کریں',
    attSaving: 'محفوظ ہو رہا ہے...',
    attSavedMsg: 'حاضری فائرسٹور میں محفوظ ہو گئی۔',
    attPresent: 'حاضر',
    attAbsent: 'غیر حاضر',
    attLate: 'تاخیر',
    attExcused: 'رخصت / معذور',
    attTotalMarked: 'کل اندراجات',
    attPresentCount: 'حاضری',
    attAbsentCount: 'غیر حاضری',
    attLateExcusedCount: 'تاخیر / رخصت',
    attPercentage: 'حاضری فیصد',
    attRosterHeading: 'کلاس حاضری شیٹ',
    attHistoryHeading: 'محفوظ شدہ حاضری ریکارڈ',
    attNoSubjectsDesc: 'حاضری لگانے کے لیے ابھی کوئی کورس دستیاب نہیں ہے۔',
    attNoStudentsDesc: 'اس کورس کی کلاس فہرست میں ابھی کوئی طالب علم شامل نہیں ہے۔ پہلے کلاس فہرست میں طلباء شامل کریں۔',
    attNoRecordsStudentDesc: 'آپ کے اکاؤنٹ کے لیے ابھی کوئی حاضری ریکارڈ درج نہیں ہوا۔',
    attAllDates: 'تمام تاریخیں',
    attEligible: '75%+ اہل',
    attShortage: '75% سے کم',
    attFilterProgram: 'بی ایس پروگرام / ڈسپلن',
    attFilterSemester: 'سمسٹر',
    attAllPrograms: 'تمام پروگرامز',
    attAllSemesters: 'تمام سمسٹرز',
    attAutoFoundEligible: 'اس ڈسپلن اور سمسٹر کے فعال طلباء خودکار طور پر مل گئے ہیں۔ آپ براہ راست حاضری لگا سکتے ہیں یا مستقل انرول کر سکتے ہیں۔',
    attQuickEnrollBtn: 'کلاس باقاعدہ انرول کریں',
    attEnrolling: 'انرول ہو رہا ہے...',
    attEnrolledSuccess: 'کلاس روسٹر باقاعدہ انرول اور سنک ہو گیا۔',
    attEnrollGuidanceTitle: 'سبجیکٹ کلاس لسٹ میں داخلہ (Enrollment) ضروری ہے',
    attEnrollGuidanceDesc: 'کالج ڈیٹابیس میں طلباء موجود ہیں، لیکن اس مخصوص مضمون کی کلاس لسٹ میں ابھی داخلہ نہیں ہوا۔',
    attTotalStudentsInDb: 'کالج ڈیٹابیس میں کل طلباء',
    attEligibleReadyToEnroll: 'اس کلاس کے لیے تیار اہل طلباء',
    attOpenClassListsBtn: 'امتحانات اور کلاس لسٹ کھولیں',
    attOpenStudentsBtn: 'طلباء کا انتظام کھولیں',
    attMismatchSemNotice: 'ڈیٹابیس کے طلباء دوسرے سمسٹرز یا پروگرام میں درج ہیں۔ طلباء کے ریکارڈ کا سمسٹر چیک کریں یا اوپر فلٹر تبدیل کریں۔',
    mrkTitle: 'نمبروں کا اندراج اور نتائج جمع کرانا',
    mrkAdminSubtitle: 'امتحانی نمبرز درج یا جائزہ لیں، اساتذہ کے جمع کردہ نتائج کی نگرانی کریں، ترمیم کھولیں اور طلباء کے لیے سرکاری نتائج شائع کریں۔',
    mrkTeacherSubtitle: 'شیڈول شدہ کورس امتحان منتخب کر کے مسودہ نمبرز درج کریں، خودکار گریڈ دیکھیں اور حتمی نتیجہ لاک کر کے جمع کرائیں۔',
    mrkSubmissionSubtitle: 'تمام شیڈول شدہ امتحانات کے درج کردہ نمبروں کا جائزہ لیں اور حتمی نتائج انتظامیہ کو لاک کر کے جمع کرائیں۔',
    mrkStudentSubtitle: 'اپنے شائع شدہ بی ایس امتحانی نمبرز، فیصد، گریڈ اور گریڈ پوائنٹس دیکھیں۔',
    mrkTabEntry: 'نمبروں کا اندراج',
    mrkTabSubmission: 'جمع کرانا اور اشاعت',
    mrkSelectExam: 'امتحان',
    mrkObtainedMarks: 'حاصل کردہ نمبر',
    mrkGrade: 'گریڈ',
    mrkGradePoint: 'گریڈ پوائنٹ',
    mrkPercentage: 'فیصد',
    mrkSaveDraft: 'مسودہ نمبر محفوظ کریں',
    mrkSaving: 'محفوظ ہو رہا ہے...',
    mrkSavedMsg: 'مسودہ نمبرز کلاؤڈ فائرسٹور میں محفوظ ہو گئے۔',
    mrkSubmitLock: 'نتائج جمع اور لاک کریں',
    mrkSubmitting: 'جمع ہو رہا ہے...',
    mrkSubmittedMsg: 'نتائج تصدیق کے لیے جمع اور لاک کر دیے گئے۔',
    mrkPublishResults: 'نتائج شائع کریں',
    mrkUnpublishResults: 'اشاعت واپس لیں',
    mrkUnlockMarks: 'ترمیم کے لیے کھولیں',
    mrkPublishedMsg: 'سرکاری امتحانی نتائج اسٹوڈنٹ پورٹل پر شائع کر دیے گئے۔',
    mrkUnlockedMsg: 'اساتذہ کی ترمیم کے لیے امتحانی نمبرز ان لاک کر دیے گئے۔',
    mrkTotalEntriesKpi: 'درج شدہ نمبرز',
    mrkLockedCountKpi: 'جمع / لاک شدہ',
    mrkPublishedCountKpi: 'شائع شدہ',
    mrkClassAvgKpi: 'کلاس اوسط',
    mrkStateNotEntered: 'باقی',
    mrkStateDraft: 'مسودہ',
    mrkStateSubmittedLocked: 'جمع شدہ (لاک)',
    mrkStatePublished: 'شائع شدہ',
    mrkNoExamsDesc: 'ابھی کوئی امتحان شیڈول نہیں ہوا۔ پہلے امتحانات اور کلاس فہرستوں میں امتحان بنائیں۔',
    mrkNoStudentsDesc: 'اس کورس میں ابھی کوئی طالب علم شامل نہیں ہے۔ پہلے کلاس فہرستوں میں طلباء شامل کریں۔',
    mrkNoPublishedResultsDesc: 'آپ کے اکاؤنٹ کے لیے ابھی کوئی شائع شدہ امتحانی نتیجہ دستیاب نہیں ہے۔',
    mrkLockedBanner: 'جمع کرانے کے بعد اس امتحان کے نمبرز لاک ہیں۔ ترمیم کے لیے ایڈمن سے ان لاک کروائیں۔',
    mrkLockWarning: 'حتمی طور پر جمع کرانے کے بعد استاد مزید تبدیلی نہیں کر سکے گا جب تک ایڈمن ان لاک نہ کرے۔',
    mrkStudentAvgGpa: 'اوسط گریڈ پوائنٹ',
    mrkFilterProgram: 'بی ایس پروگرام / ڈسپلن',
    mrkFilterSemester: 'سمسٹر',
    mrkFilterSubject: 'سبجیکٹ / کورس',
    mrkAllPrograms: 'تمام پروگرامز',
    mrkAllSemesters: 'تمام سمسٹرز',
    mrkQuickCreateExam: 'فوری امتحان بنائیں',
    mrkCreateMidtermBtn: '+ مڈٹرم امتحان (50 نمبرز)',
    mrkCreateFinalBtn: '+ فائنل امتحان (100 نمبرز)',
    mrkCreateSessionalBtn: '+ سیشنل امتحان (25 نمبرز)',
    mrkAutoFoundEligible: 'اس کورس کے فعال طلباء دستیاب ہیں۔ نمبرز درج کریں، روسٹر خودکار طور پر محفوظ ہو جائے گا۔',
    mrkQuickEnrollBtn: 'امتحان میں طلباء داخل کریں',
    mrkExamCreatedMsg: 'امتحان کامیابی سے بن گیا اور مارکس انٹری شیٹ کھل گئی۔',
    cgpAdminTitle: 'نتائج اور سی جی پی اے انجن',
    cgpAdminSubtitle: 'کریڈٹ آورز کے مطابق سمسٹر جی پی اے (SGPA) اور مجموعی سی جی پی اے (CGPA) کا حساب لگائیں، تعلیمی معیار جانچیں اور طلباء کے ریکارڈ اپ ڈیٹ کریں۔',
    cgpStudentTitle: 'سی جی پی اے اور تعلیمی حیثیت',
    cgpStudentSubtitle: 'شائع شدہ کورس نتائج کی بنیاد پر کریڈٹ آورز کے مطابق آپ کا مجموعی سی جی پی اے، سمسٹر وار جی پی اے اور تعلیمی معیار۔',
    cgpPublishedOnlyScope: 'صرف شائع شدہ نتائج (سرکاری)',
    cgpAllMarksScope: 'تمام درج شدہ نمبرز (عارضی جائزہ)',
    cgpSyncAllBtn: 'طلباء کے ریکارڈ میں سی جی پی اے محفوظ کریں',
    cgpSyncing: 'محفوظ ہو رہا ہے...',
    cgpSyncedMsg: 'حساب شدہ سی جی پی اے اور تعلیمی حیثیت طلباء کے فائرسٹور ریکارڈ میں محفوظ ہو گئی۔',
    cgpStudentsAssessedKpi: 'جانچے گئے طلباء',
    cgpAvgCgpaKpi: 'کالج اوسط سی جی پی اے',
    cgpGoodStandingKpi: 'اچھا تعلیمی معیار',
    cgpProbationKpi: 'پروبیشن پر',
    cgpComputedCgpa: 'حساب شدہ سی جی پی اے',
    cgpStoredCgpa: 'محفوظ سی جی پی اے',
    cgpCreditsEarned: 'کریڈٹ آورز (کامیاب / کل)',
    cgpQualityPoints: 'کوالٹی پوائنٹس',
    cgpStanding: 'تعلیمی حیثیت',
    cgpStandingGood: 'تسلی بخش معیار',
    cgpStandingProbation: 'تعلیمی پروبیشن',
    cgpStandingPending: 'نتائج کے منتظر',
    cgpSyncNeeded: 'اپ ڈیٹ درکار',
    cgpInSync: 'مطابقت پذیر',
    cgpViewBreakdown: 'تفصیل دیکھیں',
    cgpSemesterSgpTitle: 'سمسٹر وار جی پی اے تفصیل',
    cgpCourseBreakdownTitle: 'کورس اور کریڈٹ آورز کے مطابق گریڈ تفصیل',
    cgpSgpaLabel: 'سمسٹر جی پی اے',
    cgpEmptyLedgerDesc: 'منتخب کردہ فلٹرز کے مطابق کوئی بی ایس طالب علم نہیں ملا۔',
    cgpEmptyStudentDesc: 'جیسے ہی امتحانی نتائج شائع ہوں گے، آپ کا سمسٹر جی پی اے اور مجموعی سی جی پی اے خودکار طور پر یہاں ظاہر ہو گا۔',
    trnAdminTitle: 'سرکاری بی ایس تعلیمی ٹرانسکرپٹس',
    trnAdminSubtitle: 'سمسٹر جی پی اے، مجموعی سی جی پی اے اور گریڈنگ معیار کے ساتھ مستند دو لسانی بی ایس تعلیمی ٹرانسکرپٹ تیار اور پرنٹ کریں۔',
    trnStudentTitle: 'سرکاری تعلیمی ٹرانسکرپٹ',
    trnStudentSubtitle: 'اپنے تصدیق شدہ سمسٹر وار بی ایس نتائج اور مجموعی سی جی پی اے کا سرکاری ٹرانسکرپٹ دیکھیں اور پرنٹ / پی ڈی ایف کریں۔',
    trnPrintBtn: 'پرنٹ / پی ڈی ایف محفوظ کریں',
    trnSelectStudent: 'بی ایس طالب علم منتخب کریں',
    trnOfficialHeading: 'سرکاری تعلیمی ٹرانسکرپٹ (بیچلر آف اسٹڈیز)',
    trnProvisionalTag: 'عارضی جائزہ (غیر شائع شدہ نمبرز شامل ہیں)',
    trnIssueDate: 'تاریخِ اجراء',
    trnAttemptedCredits: 'کل کریڈٹ آورز',
    trnEarnedCredits: 'کامیاب کریڈٹ آورز',
    trnGradingLegend: 'گریڈنگ پیمانہ (4.00): A (85%+) = 4.00 · A- (80-84%) = 3.70 · B+ (75-79%) = 3.30 · B (70-74%) = 3.00 · B- (65-69%) = 2.70 · C+ (60-64%) = 2.30 · C (55-59%) = 2.00 · C- (50-54%) = 1.70 · D (40-49%) = 1.00 · F (<40%) = 0.00',
    trnControllerSign: 'کنٹرولر امتحانات',
    trnPrincipalSign: 'پرنسپل / ڈین آف اسٹڈیز',
    trnNoStudentsDesc: 'ابھی کوئی بی ایس طالب علم ریکارڈ موجود نہیں۔ پہلے طلباء کے ریکارڈ شامل کریں۔',
    trnNoMarksDesc: 'اس ٹرانسکرپٹ کے لیے ابھی کوئی شائع شدہ یا درج شدہ امتحانی نتائج موجود نہیں۔',
    repTitle: 'ادارہ جاتی رپورٹس اور تجزیات',
    repSubtitle: 'بی ایس پروگرام طلباء کی تعداد، 75% حاضری کی پابندی، گریڈ کی تقسیم اور اساتذہ کے تدریسی بوجھ کی مکمل رپورٹس۔',
    repExportCsv: 'CSV برآمد کریں',
    repPrintReport: 'رپورٹ پرنٹ کریں',
    repTabPrograms: 'پروگرام اور بیچز',
    repTabAttendance: 'حاضری کی پابندی',
    repTabResults: 'گریڈز اور پروبیشن',
    repTabAdmissionsFaculty: 'اساتذہ کا تدریسی بوجھ',
    repKpiActiveStudents: 'فعال بی ایس طلباء',
    repKpiOverallAttendance: 'مجموعی حاضری تناسب',
    repKpiAdmissionConversion: 'داخلہ منظوری تناسب',
    repAllCourses: 'تمام کورسز',
    repShortageOnly: 'صرف 75% سے کم حاضری',
    repSessionsMarked: 'کل کلاسز',
    repAttended: 'حاضر کلاسز',
    repCourseCount: 'مضامین',
    repGradeDistribution: 'شائع شدہ امتحانات میں گریڈز کی تقسیم',
    repGradeCount: 'تعداد',
    repSharePct: 'تناسب %',
    repProbationRiskList: 'کم از کم جی پی اے سے نیچے طلباء',
    repAdmissionsFunnel: 'پروگرام کے مطابق بی ایس داخلہ میرٹ اور کامیابی',
    repFacultyWorkload: 'اساتذہ کے کورسز اور کریڈٹ آورز کا بوجھ',
    repAvgMerit: 'اوسط میرٹ %',
    repConversionRate: 'داخلہ %',
    repNoRecordsYet: 'اس رپورٹ کے لیے ابھی کوئی ریکارڈ دستیاب نہیں ہے۔',
    tpDashboardHeading: 'استاد ورک اسپیس اور پروفائل',
    tpDashboardSubheading: 'اپنے تفویض کردہ بی ایس کورسز، روزانہ حاضری، کلاس فہرستیں اور امتحانی نتائج کا انتظام کریں۔',
    tpRefreshBtn: 'تازہ کریں',
    tpQuickActions: 'فوری عمل',
    tpOpenClassList: 'کلاس فہرست',
    tpTakeAttendance: 'حاضری',
    tpEnterMarks: 'نمبرز درج کریں',
    tpSubmitResults: 'نتائج جمع کرائیں',
    tpCourseLoadHeading: 'تفویض کردہ بی ایس کورسز اور تدریسی بوجھ',
    tpEnrolledCount: 'شامل طلباء',
    tpAttendanceSessions: 'حاضری سیشنز',
    tpSubmittedMarksKpi: 'جمع شدہ / لاک نمبرز',
    tpExportRosterCsv: 'CSV برآمد کریں',
    tpRosterPrintHeading: 'سرکاری کورس کلاس فہرست',
    tpAdminPreviewOverviewHeading: 'استاد پروفائل کا پیش نظارہ',
    tpPreviewNotSignedInNote: 'اس استاد نے ابھی تک پورٹل میں سائن ان نہیں کیا؛ ان کے ریکارڈ سے منسلک کورسز نیچے دکھائے جا رہے ہیں۔',
    tpPreviewTeacherLabel: 'ایڈمن استاد پیش نظارہ',
    tpPreviewAllTeachers: 'تمام اساتذہ (مشترکہ)',
    ntcTitle: 'ادارہ جاتی اعلانات اور سرکلرز',
    ntcSubtitle: 'انگریزی اور اردو میں دو لسانی اعلانات براہ راست ایڈمن، استاد اور طالب علم پورٹلز پر شائع کریں۔',
    ntcAddBtn: 'نیا اعلان شائع کریں',
    ntcEditTitle: 'اعلان میں ترمیم کریں',
    ntcSaveBtn: 'اعلان محفوظ کریں',
    ntcAudienceLabel: 'مطلوبہ صارفین',
    ntcAudienceAll: 'تمام پورٹلز',
    ntcAudienceTeacher: 'اساتذہ کرام',
    ntcAudienceStudent: 'بی ایس طلباء',
    ntcAudienceAdmin: 'صرف ایڈمنسٹریٹرز',
    ntcTitleEn: 'اعلان کا عنوان (انگریزی)',
    ntcTitleUr: 'اعلان کا عنوان (اردو)',
    ntcBodyEn: 'اعلان کا پیغام (انگریزی)',
    ntcBodyUr: 'اعلان کا پیغام (اردو)',
    ntcTotalKpi: 'کل اعلانات',
    ntcAllPortalsKpi: 'تمام پورٹلز',
    ntcTeacherKpi: 'اساتذہ',
    ntcStudentKpi: 'طلباء',
    ntcSearchPlaceholder: 'انگریزی یا اردو عنوان اور پیغام سے تلاش کریں...',
    ntcEmptyTitle: 'ابھی کوئی اعلان شائع نہیں ہوا',
    ntcEmptyDesc: 'امتحانات کی تاریخوں، تعطیلات یا تعلیمی سرکلرز کو تمام پورٹلز پر شائع کرنے کے لیے پہلا اعلان بنائیں۔',
    batchTabManual: 'انفرادی اندراج (مینول)',
    batchTabBulk: 'بیچ امپورٹ (ایکسل / ورڈ)',
    batchImportBtn: 'بیچ امپورٹ',
    batchUploadLabel: 'ایکسل (.xlsx, .xls, .csv) یا ورڈ (.docx, .doc) فائل اپ لوڈ کریں',
    batchUploadHint: 'ٹیمپلیٹ کے تمام کالم خودکار طور پر میپ ہو جاتے ہیں؛ خالی اختیاری خانے قبول کیے جاتے ہیں۔',
    batchDownloadExcel: 'ایکسل ٹیمپلیٹ ڈاؤن لوڈ (.xlsx)',
    batchDownloadWord: 'ورڈ ٹیمپلیٹ ڈاؤن لوڈ (.doc)',
    batchPasteLabel: 'یا ایکسل / ورڈ سے کاپی کر کے یہاں پیسٹ کریں',
    batchPastePlaceholder: 'ایکسل یا ورڈ ٹیبل سے قطاریں کاپی کر کے یہاں پیسٹ کریں (Ctrl+V)...',
    batchParseBtn: 'پیسٹ شدہ ریکارڈ لوڈ کریں',
    batchDefaultsHeading: 'پروگرام، سمسٹر، سیشن اور حیثیت کی ابتدائی ترجیحات (خالی خانوں کے لیے)',
    batchSelectDefaultsFirstHint: 'ایکسل یا ورڈ اپ لوڈ اور پیسٹ کھولنے کے لیے پہلے اوپر بی ایس پروگرام اور سمسٹر منتخب کریں۔ اگر آپ کی فائل میں یہ کالم پہلے سے بھرے ہوں تو فائل والا ڈیٹا خودکار طور پر لاگو ہو جائے گا۔',
    batchPreviewHeading: 'محفوظ کرنے سے پہلے ریکارڈ کا جائزہ لیں',
    batchImportAllBtn: 'تیار ریکارڈز محفوظ کریں',
    batchImporting: 'ریکارڈز محفوظ ہو رہے ہیں...',
    batchRemoveRow: 'ہٹائیں',
    batchClearAll: 'فہرست صاف کریں',
    batchRowReady: 'تیار',
    batchRowDuplicate: 'پہلے سے موجود',
    batchRowInvalid: 'لازمی خانہ خالی',
    batchRequiredStudentHint: 'صرف رول نمبر اور طالب علم کا نام لازمی ہیں۔ باقی تمام خانے (ولدیت، ای میل، فون، بیچ وغیرہ) خالی چھوڑنے پر بھی ریکارڈ محفوظ ہو جائے گا۔',
    batchRequiredTeacherHint: 'صرف ایمپلائی کوڈ اور پورا نام لازمی ہیں۔ باقی تمام خانے (ای میل، عہدہ، شعبہ، قابلیت) خالی چھوڑنے پر بھی ریکارڈ محفوظ ہو جائے گا۔',
    batchRequiredSubjectHint: 'کورس کوڈ اور کم از کم ایک عنوان (انگریزی یا اردو) لازمی ہے۔ اساتذہ کو ابھی یا سال کے دوران کسی بھی وقت آسانی سے تفویض یا تبدیل کیا جا سکتا ہے۔',
    batchNoValidRows: 'محفوظ کرنے سے پہلے کم از کم ایک درست ریکارڈ شامل یا اپ لوڈ کریں جس میں لازمی خانے پُر ہوں۔',
    batchSuccessSummary: 'بیچ اندراج مکمل ہو گیا: نئے ریکارڈز محفوظ ہو گئے اور دہرائے گئے ریکارڈز چھوڑ دیے گئے۔',
    subAssignTeacherInline: 'فوری استاد تفویض / تبدیل کریں',
    subReassignedToast: 'کورس، کلاس لسٹ اور امتحانات کے لیے استاد کی تفویض اپ ڈیٹ ہو گئی۔',
    subTitleMutualHint: 'انگریزی یا اردو میں سے کوئی ایک عنوان درج کرنا کافی ہے، دوسرا خالی چھوڑا جا سکتا ہے۔',
    raDirectoryTitle: 'اساتذہ اور طلباء کی خودکار رسائی فہرست',
    raDirectorySubtitle:
      'ٹیچر ریکارڈ یا اسٹوڈنٹ ریکارڈ میں شامل ہونے والا ہر استاد اور طالب علم خودکار طور پر یہاں ظاہر ہوتا ہے۔ آپ کسی بھی رکن کو یہاں سے فعال یا غیر فعال کر سکتے ہیں۔',
    raKpiTotal: 'کل خودکار ریکارڈز',
    raKpiTeachers: 'اساتذہ',
    raKpiStudents: 'طلباء',
    raKpiActiveInactive: 'فعال / غیر فعال',
    raSearchPlaceholder: 'کوڈ، رول نمبر، نام، ای میل یا شعبہ سے تلاش کریں...',
    raFilterAll: 'سب',
    raFilterTeachers: 'اساتذہ',
    raFilterStudents: 'طلباء',
    raStatusAll: 'تمام حیثیتیں',
    raStatusActiveOnly: 'صرف فعال',
    raStatusInactiveOnly: 'صرف غیر فعال',
    raEmptyTitle: 'کوئی استاد یا طالب علم ریکارڈ نہیں ملا',
    raEmptyDesc: 'اساتذہ یا طلباء کے ریکارڈ شامل کریں، وہ خودکار طور پر یہاں ظاہر ہو جائیں گے۔',
    raColCode: 'کوڈ / رول نمبر',
    raColNameEmail: 'نام اور ای میل',
    raColRole: 'پورٹل کردار',
    raColDeptProgram: 'شعبہ / پروگرام',
    raColAccessStatus: 'رسائی کی صورتحال',
    raAccessInactive: 'غیر فعال (بند)',
    raAccessSignedIn: 'فعال · لاگ ان شدہ',
    raAccessInvited: 'فعال · مدعو',
    raAccessNotInvited: 'فعال · دعوت باقی',
    raAccessNoEmail: 'ای میل نہیں',
    raEnableLoginBtn: 'لاگ ان فعال کریں',
    raActivateBtn: 'فعال کریں',
    raDeactivateBtn: 'غیر فعال کریں',
    raMarkedInactiveMsg: 'ریکارڈ، پورٹل اکاؤنٹ اور دعوت نامہ غیر فعال کر دیے گئے۔',
    raMarkedActiveMsg: 'ریکارڈ، پورٹل اکاؤنٹ اور دعوت نامہ فعال کر دیے گئے۔',
    raTabTeachers: 'اساتذہ (Teachers)',
    raTabStudents: 'طلباء (Students)',
    raActiveCount: 'فعال',
    raInactiveCount: 'غیر فعال',
    raTeachersEmptyDesc: 'اساتذہ کے انتظام میں استاد شامل کریں، وہ خودکار طور پر یہاں آ جائیں گے۔',
    raStudentsEmptyDesc: 'طلباء کے انتظام میں طالب علم شامل کریں، وہ خودکار طور پر یہاں آ جائیں گے۔',
  },
};
