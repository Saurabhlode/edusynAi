const dashboards = {
  admin: [
    { title: "User Management", text: "Add, edit, and manage user accounts." },
    { title: "Daily Overview", text: "Check key numbers and platform activity." },
    { title: "Content Review", text: "Review materials shared by teachers." }
  ],
  teacher: [
    { title: "My Classes", text: "Handle your timetable and attendance." },
    { title: "Assignments", text: "Create, review, and grade student work." },
    { title: "Student Progress", text: "Track class performance at a glance." }
  ],
  student: [
    { title: "My Courses", text: "Open class notes and learning material." },
    { title: "Homework", text: "Submit work and keep up with deadlines." },
    { title: "Results", text: "See marks, feedback, and progress updates." }
  ]
};

let selectedRole = "admin";
let barChart = null;
let pieChart = null;
let teacherSlotsDraft = [];
let teachersCache = [];
let studentsCache = [];

const roleTabs = document.querySelectorAll(".tab");
const messageEl = document.getElementById("message");
const loginPanel = document.getElementById("loginPanel");
const dashboardPanel = document.getElementById("dashboardPanel");
const dashRole = document.getElementById("dashRole");
const dashTitle = document.getElementById("dashTitle");
const dashboardCards = document.getElementById("dashboardCards");
const dashHeaderEl = document.querySelector(".dash-header");
const mobileDashboardEl = document.getElementById("mobileDashboard");
const moduleGridEl = document.getElementById("moduleGrid");
const moduleStatusEl = document.getElementById("moduleStatus");
const mobileMenuBtn = document.getElementById("mobileMenuBtn");
const closeMenuBtn = document.getElementById("closeMenuBtn");
const dashboardMenuEl = document.getElementById("dashboardMenu");
const menuBackdropEl = document.getElementById("menuBackdrop");
const mobileSearchBtn = document.getElementById("mobileSearchBtn");
const mobileRefreshBtn = document.getElementById("mobileRefreshBtn");
const mobileLogoutBtn = document.getElementById("mobileLogoutBtn");
const mobileBottomNav = document.getElementById("mobileBottomNav");
const logoutBtn = document.getElementById("logoutBtn");
const adminOverview = document.getElementById("adminOverview");
const adminOverviewTitleEl = document.getElementById("adminOverviewTitle");
const teacherAttendancePanel = document.getElementById("teacherAttendancePanel");
const studentAttendanceSection = document.getElementById("studentAttendanceSection");
const overviewForm = document.getElementById("overviewForm");
const overviewMessage = document.getElementById("overviewMessage");
const loginForm = document.getElementById("loginForm");
const loginEmailEl = document.getElementById("loginEmail");
const loginPasswordEl = document.getElementById("loginPassword");
const googleLoginPanel = document.getElementById("googleLoginPanel");
const googleLoginBtn = document.getElementById("googleLoginBtn");
const googleLoginHint = document.getElementById("googleLoginHint");

const teacherForm = document.getElementById("teacherForm");
const teacherIdEl = document.getElementById("teacherId");
const teacherNameEl = document.getElementById("teacherName");
const teacherEmailEl = document.getElementById("teacherEmail");
const teacherSubjectsEl = document.getElementById("teacherSubjects");
const teacherMessageEl = document.getElementById("teacherMessage");
const conflictWarningEl = document.getElementById("conflictWarning");
const slotDayEl = document.getElementById("slotDay");
const slotStartEl = document.getElementById("slotStart");
const slotEndEl = document.getElementById("slotEnd");
const slotClassroomEl = document.getElementById("slotClassroom");
const slotListEl = document.getElementById("slotList");
const addSlotBtn = document.getElementById("addSlotBtn");
const cancelTeacherEditBtn = document.getElementById("cancelTeacherEdit");
const teacherTableBody = document.getElementById("teacherTableBody");
const studentForm = document.getElementById("studentForm");
const studentIdEl = document.getElementById("studentId");
const studentNameEl = document.getElementById("studentName");
const studentEmailEl = document.getElementById("studentEmail");
const studentClassEl = document.getElementById("studentClass");
const studentDivisionEl = document.getElementById("studentDivision");
const studentAttendanceEl = document.getElementById("studentAttendance");
const studentMessageEl = document.getElementById("studentMessage");
const cancelStudentEditBtn = document.getElementById("cancelStudentEdit");
const studentTableBody = document.getElementById("studentTableBody");
const studentCsvFileEl = document.getElementById("studentCsvFile");
const uploadCsvBtn = document.getElementById("uploadCsvBtn");
const csvMessageEl = document.getElementById("csvMessage");
const subjectForm = document.getElementById("subjectForm");
const subjectIdEl = document.getElementById("subjectId");
const subjectNameEl = document.getElementById("subjectName");
const subjectHoursEl = document.getElementById("subjectHours");
const subjectFacultyEl = document.getElementById("subjectFaculty");
const subjectSemesterEl = document.getElementById("subjectSemester");
const subjectCancelBtn = document.getElementById("subjectCancelBtn");
const subjectMessageEl = document.getElementById("subjectMessage");
const subjectTableBody = document.getElementById("subjectTableBody");

const classroomForm = document.getElementById("classroomForm");
const classroomIdEl = document.getElementById("classroomId");
const classroomNameEl = document.getElementById("classroomName");
const classroomCapacityEl = document.getElementById("classroomCapacity");
const classroomTypeEl = document.getElementById("classroomType");
const classroomCancelBtn = document.getElementById("classroomCancelBtn");
const classroomMessageEl = document.getElementById("classroomMessage");
const classroomTableBody = document.getElementById("classroomTableBody");

const timetableForm = document.getElementById("timetableForm");
const ttSemesterEl = document.getElementById("ttSemester");
const ttWorkingDaysEl = document.getElementById("ttWorkingDays");
const ttDurationEl = document.getElementById("ttDuration");
const ttMessageEl = document.getElementById("ttMessage");
const ttWarningEl = document.getElementById("ttWarning");
const ttTableBody = document.getElementById("ttTableBody");
const ttPdfBtn = document.getElementById("ttPdfBtn");

const holidayForm = document.getElementById("holidayForm");
const holidayDateEl = document.getElementById("holidayDate");
const holidayNameEl = document.getElementById("holidayName");
const holidayMessageEl = document.getElementById("holidayMessage");
const holidaySuggestionsEl = document.getElementById("holidaySuggestions");

const attendanceOtpForm = document.getElementById("attendanceOtpForm");
const attClassEl = document.getElementById("attClass");
const attDivisionEl = document.getElementById("attDivision");
const attSubjectEl = document.getElementById("attSubject");
const attMessageEl = document.getElementById("attMessage");
const attReportBtn = document.getElementById("attReportBtn");
const attExcelBtn = document.getElementById("attExcelBtn");
const attPdfBtn = document.getElementById("attPdfBtn");
const attTableBody = document.getElementById("attTableBody");
const defaulterBox = document.getElementById("defaulterBox");
const studentOtpForm = document.getElementById("studentOtpForm");
const studentOtpEl = document.getElementById("studentOtp");
const studentOtpMessageEl = document.getElementById("studentOtpMessage");
const studentOtpSessionInfoEl = document.getElementById("studentOtpSessionInfo");
const studentRefreshOtpBtn = document.getElementById("studentRefreshOtpBtn");
const studentModuleDataPanel = document.getElementById("studentModuleDataPanel");
const studentModuleDataTitleEl = document.getElementById("studentModuleDataTitle");
const studentModuleDataBodyEl = document.getElementById("studentModuleDataBody");

const reportsLoadBtn = document.getElementById("reportsLoadBtn");
const reportsMessageEl = document.getElementById("reportsMessage");
const reportsSummaryEl = document.getElementById("reportsSummary");
const teacherWorkloadCanvas = document.getElementById("teacherWorkloadChart");
const subjectDistributionCanvas = document.getElementById("subjectDistributionChart");

const roleForm = document.getElementById("roleForm");
const newRoleNameEl = document.getElementById("newRoleName");
const resetPasswordForm = document.getElementById("resetPasswordForm");
const secEmailEl = document.getElementById("secEmail");
const secRoleEl = document.getElementById("secRole");
const secPasswordEl = document.getElementById("secPassword");
const accountToggleForm = document.getElementById("accountToggleForm");
const accEmailEl = document.getElementById("accEmail");
const accRoleEl = document.getElementById("accRole");
const accEnabledEl = document.getElementById("accEnabled");
const loadAccountsBtn = document.getElementById("loadAccountsBtn");
const accountsTableBody = document.getElementById("accountsTableBody");
const loadLoginActivityBtn = document.getElementById("loadLoginActivityBtn");
const securityMessageEl = document.getElementById("securityMessage");
const loginActivityListEl = document.getElementById("loginActivityList");

const featureForm = document.getElementById("featureForm");
const featDarkModeEl = document.getElementById("featDarkMode");
const featEmailEl = document.getElementById("featEmail");
const featSmsEl = document.getElementById("featSms");
const featBackupEl = document.getElementById("featBackup");
const emailNotifyForm = document.getElementById("emailNotifyForm");
const notifyContactListEl = document.getElementById("notifyContactList");
const notifyToEl = document.getElementById("notifyTo");
const notifySubjectEl = document.getElementById("notifySubject");
const notifyBodyEl = document.getElementById("notifyBody");
const smsOtpForm = document.getElementById("smsOtpForm");
const smsPhoneEl = document.getElementById("smsPhone");
const backupBtn = document.getElementById("backupBtn");
const boosterMessageEl = document.getElementById("boosterMessage");
const integrationStatusEl = document.getElementById("integrationStatus");

let subjectsCache = [];
let classroomsCache = [];
let timetableCache = [];
let timetableMetaCache = {};
let teacherWorkloadChart = null;
let subjectDistributionChart = null;
let moduleQuery = "";
let studentModuleData = null;
let notifyContactsCache = [];
let managedAccountsCache = [];
let mobileNavView = "dashboard";
let isDashboardMenuOpen = false;

const SESSION_KEYS = {
  role: "edusyncRole",
  name: "edusyncName",
  email: "edusyncEmail",
  token: "edusyncToken"
};

const adminModulePanels = [
  "overviewEditorPanel",
  "teacherManagementPanel",
  "studentManagementPanel",
  "subjectManagementPanel",
  "classroomManagementPanel",
  "timetablePanel",
  "holidayManagerPanel",
  "reportsPanel",
  "securityPanel",
  "featuresPanel",
  "upcomingHolidayPanel",
  "overviewChartsPanel"
];

const studentPanels = ["studentModuleDataPanel", "studentOtpPanel"];

const roleModules = {
  admin: [
    { id: "overview", icon: "OV", label: "Overview", targetId: "overviewEditorPanel", action: "loadOverview" },
    { id: "teachers", icon: "TC", label: "Teachers", targetId: "teacherManagementPanel", action: "loadTeachers" },
    { id: "students", icon: "ST", label: "Students", targetId: "studentManagementPanel", action: "loadStudents" },
    { id: "subjects", icon: "SB", label: "Subjects", targetId: "subjectManagementPanel", action: "loadSubjects" },
    { id: "classrooms", icon: "CR", label: "Classrooms", targetId: "classroomManagementPanel", action: "loadClassrooms" },
    { id: "timetable", icon: "TT", label: "Timetable", targetId: "timetablePanel", action: "loadTimetable" },
    { id: "holiday", icon: "HD", label: "Holiday", targetId: "holidayManagerPanel", action: "loadHolidays" },
    { id: "reports", icon: "RP", label: "Reports", targetId: "reportsPanel", action: "loadReports" },
    { id: "security", icon: "SC", label: "Security", targetId: "securityPanel", action: "loadLoginActivity" },
    { id: "features", icon: "FT", label: "Features", targetId: "featuresPanel", action: "loadFeatures" },
    { id: "notifications", icon: "NT", label: "Phone OTP", targetId: "featuresPanel", action: "loadIntegrationsStatus" },
    { id: "backup", icon: "BK", label: "Backup", targetId: "featuresPanel", action: "loadIntegrationsStatus" }
  ],
  teacher: [
    { id: "attendance_otp", icon: "AO", label: "Attendance OTP", targetId: "teacherAttendancePanel" },
    { id: "attendance_report", icon: "AR", label: "Attendance Report", targetId: "teacherAttendancePanel", action: "loadAttendanceReport" },
    { id: "timetable", icon: "TT", label: "Timetable" },
    { id: "subjects", icon: "SB", label: "Subjects" },
    { id: "assignments", icon: "AS", label: "Assignments" },
    { id: "announcement", icon: "AN", label: "Announcement" },
    { id: "progress", icon: "PG", label: "Class Progress" },
    { id: "connect", icon: "CN", label: "Connect" }
  ],
  student: [
    { id: "timetable", icon: "TT", label: "Timetable", action: "openStudentModule", targetId: "studentModuleDataPanel" },
    { id: "event", icon: "EV", label: "Event", action: "openStudentModule", targetId: "studentModuleDataPanel" },
    { id: "assignment", icon: "AS", label: "Assignment", action: "openStudentModule", targetId: "studentModuleDataPanel" },
    { id: "attendance", icon: "AT", label: "Attendance", action: "openStudentModule", targetId: "studentOtpPanel" },
    { id: "subjects", icon: "SB", label: "Subject & Syllabus", action: "openStudentModule", targetId: "studentModuleDataPanel" },
    { id: "exam", icon: "EX", label: "Exam", action: "openStudentModule", targetId: "studentModuleDataPanel" },
    { id: "announcement", icon: "AN", label: "Announcement", action: "openStudentModule", targetId: "studentModuleDataPanel" },
    { id: "holiday", icon: "HD", label: "Holiday", action: "openStudentModule", targetId: "studentModuleDataPanel" },
    { id: "result", icon: "RS", label: "Result", action: "openStudentModule", targetId: "studentModuleDataPanel" },
    { id: "connect", icon: "CN", label: "Connect", action: "openStudentModule", targetId: "studentModuleDataPanel" },
    { id: "quiz", icon: "QZ", label: "Quiz", action: "openStudentModule", targetId: "studentModuleDataPanel" },
    { id: "study", icon: "SM", label: "Study Material", action: "openStudentModule", targetId: "studentModuleDataPanel" },
    { id: "fees", icon: "FE", label: "Fees", action: "openStudentModule", targetId: "studentModuleDataPanel" },
    { id: "classmates", icon: "CM", label: "Classmates", action: "openStudentModule", targetId: "studentModuleDataPanel" },
    { id: "self_attendance", icon: "SA", label: "Self Attendance", action: "openStudentModule", targetId: "studentOtpPanel" }
  ]
};
