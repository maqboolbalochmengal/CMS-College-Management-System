# Security Specification & Threat Model — Al-Qalam BS College Management System

## 1. Data Invariants
1. **Identity & Privilege Invariant**: Users cannot self-assign `admin`, `teacher`, or `student` roles during registration unless their verified email matches the bootstrapped administrator (`anasmengalbaloch@gmail.com`) or an active, admin-issued `roleInvites` document whose `email` strictly matches `request.auth.token.email`. Uninvited users are restricted to `role: "pending"` and `status: "pending"`.
2. **Owner & Immutability Invariant**: A user's `uid`, `email`, and `createdAt` are immutable after document creation. Non-admin users can only update their own `displayName`, `preferredLanguage`, `phone`, and `updatedAt`.
3. **Academic Hierarchy Integrity**: Subjects must reference an existing `Program` (`exists(/databases/$(database)/documents/programs/$(incoming().programId))`). Enrollments must reference existing `Student`, `Subject`, and `Semester` documents. Marks must reference existing `Exam`, `Subject`, and `Student` documents.
4. **PII Isolation**: User profiles (`/users/{uid}`), student personal records (`/students/{studentId}`), and admission applications (`/admissions/{admissionId}`) are never readable via blanket `isSignedIn()` queries. Students may only read their own record; teachers read academic rosters via `/enrollments` without accessing student private contact PII.
5. **Terminal State Locking**: Once a mark record reaches `isLocked == true`, teachers can no longer modify it; only an active `admin` can unlock or correct locked examination results.
6. **Temporal & Size Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time` on write, all document IDs must match `^[a-zA-Z0-9_\\-]+$` with length `<= 128`, and every string field enforces explicit `.size()` boundaries.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Escalation to Admin**: Non-admin authenticated user attempts `POST /users/{uid}` with `role: "admin", status: "active"`. -> **Expected: `PERMISSION_DENIED`**.
2. **Email Spoofing (Unverified Email)**: User with `email: "anasmengalbaloch@gmail.com"` and `email_verified: false` attempts admin read/write. -> **Expected: `PERMISSION_DENIED`**.
3. **Shadow Field Injection on User Update**: Authenticated student updates `/users/{uid}` with `displayName` plus ghost field `role: "teacher"`. -> **Expected: `PERMISSION_DENIED`**.
4. **Blanket User List Scraping**: Non-admin user attempts `list` on `/users` or `/students`. -> **Expected: `PERMISSION_DENIED`**.
5. **Cross-Student PII Read**: Student A attempts `get` on `/students/{studentB_id}`. -> **Expected: `PERMISSION_DENIED`**.
6. **Orphaned Subject Creation**: Admin attempts to create a subject with non-existent `programId: "fake-prog-999"`. -> **Expected: `PERMISSION_DENIED`**.
7. **ID Poisoning**: Attacker attempts to write `/programs/{2000_char_id}` or `/programs/bad$id!`. -> **Expected: `PERMISSION_DENIED`**.
8. **Cross-Teacher Marks Tampering**: Teacher A attempts to update marks belonging to Teacher B (`teacherUid != request.auth.uid`). -> **Expected: `PERMISSION_DENIED`**.
9. **Locked Result Modification**: Teacher attempts to alter `/marks/{markId}` after `isLocked == true`. -> **Expected: `PERMISSION_DENIED`**.
10. **Client-Spoofed Timestamp**: User submits `createdAt` backdated to `2020-01-01` instead of `request.time`. -> **Expected: `PERMISSION_DENIED`**.
11. **Unpublished Exam / Marks Leak**: Student queries `/marks` where `isPublished == false`. -> **Expected: `PERMISSION_DENIED`**.
12. **Teacher Creating Unauthorized Program**: Teacher attempts `create` on `/programs/{id}` or `/admissions/{id}`. -> **Expected: `PERMISSION_DENIED`**.
