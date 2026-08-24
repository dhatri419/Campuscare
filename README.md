# CampusCare — Browser Storage Data Reference

> This document lists **only the data items** stored in the browser's `localStorage` and `sessionStorage` by the CampusCare web app. Project files are not listed here.

---

## 📦 localStorage Data

> Persists in the browser **even after** the tab/window is closed.

### 1. `user_<reg_num>`
- **What it stores:** Student login credentials (fallback mode)
- **Data stored:**
  ```json
  {
    "reg_num": "student registration number",
    "password": "student password"
  }
  ```
- **When:** Saved during **registration** only if the backend server is unreachable (offline / `file:///` mode)
- **Used by:** Login form to authenticate in offline mode

---

### 2. `my_complaints_<reg_num>`
- **What it stores:** List of grievance/complaint tickets submitted by a student
- **Data stored (array of objects):**
  ```json
  [
    {
      "id": 123,
      "reg_num": "student registration number",
      "category": "e.g. Infrastructure / Hostel / Academic",
      "priority": "e.g. Critical / High / Medium / Low",
      "location": "location description",
      "maps_link": "Google Maps URL (if GPS shared)",
      "description": "detailed complaint description",
      "status": "e.g. Under Review / Urgent Triage",
      "timestamp": "2026-08-24T06:00:00.000Z"
    }
  ]
  ```
- **When:** Saved during **complaint submission** only if the backend server is unreachable
- **Note:** Only complaints from the **last 24 hours** are shown; older entries are ignored
- **Used by:** Student dashboard (to show "My Complaints") and Admin panel (reads all `my_complaints_*` keys to show a combined view)

---

## 🕐 sessionStorage Data

> Cleared automatically when the **browser tab or window is closed**.

### 3. `campuscare_visited`
- **What it stores:** A simple flag `"1"`
- **Purpose:** Marks that the user has already seen the welcome/splash animation — skips it on page reload

---

### 4. `campuscare_user`
- **What it stores:** Currently logged-in student session (on the main `index.html` page)
- **Data stored:**
  ```json
  {
    "reg_num": "student registration number",
    "name": "student name",
    "...": "other profile fields from the server"
  }
  ```
- **Cleared:** On student logout

---

### 5. `campuscare_student`
- **What it stores:** Currently logged-in student session (on the `student.html` dashboard page)
- **Data stored:** Same structure as `campuscare_user` above
- **Cleared:** On logout from the student dashboard

---

### 6. `campuscare_faculty`
- **What it stores:** Currently logged-in faculty member's session
- **Data stored:**
  ```json
  {
    "faculty_id": "faculty ID",
    "name": "faculty name",
    "...": "other profile fields from the server"
  }
  ```
- **Cleared:** On faculty logout

---

### 7. `campuscare_admin_token`
- **What it stores:** Admin authentication token
- **Data stored:** A token string (e.g. `"admin"` or a server-issued token)
- **Purpose:** Authorizes admin-only API calls in the admin dashboard
- **Cleared:** On admin logout

---

## 📋 Quick Summary Table

| # | Key | Storage Type | Data Category | Persists After Close? |
|---|---|---|---|---|
| 1 | `user_<reg_num>` | `localStorage` | Student credentials | ✅ Yes |
| 2 | `my_complaints_<reg_num>` | `localStorage` | Complaint tickets | ✅ Yes (24hr window) |
| 3 | `campuscare_visited` | `sessionStorage` | Splash screen flag | ❌ No |
| 4 | `campuscare_user` | `sessionStorage` | Student login session | ❌ No |
| 5 | `campuscare_student` | `sessionStorage` | Student dashboard session | ❌ No |
| 6 | `campuscare_faculty` | `sessionStorage` | Faculty login session | ❌ No |
| 7 | `campuscare_admin_token` | `sessionStorage` | Admin auth token | ❌ No |

> **Note:** Items 1 & 2 (`localStorage`) are only written when the Node.js backend is **offline**. When the server is running normally, all data goes into `campuscare.db` (SQLite) instead.
