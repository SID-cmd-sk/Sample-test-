============================================================
  SR MANAGER — SERVICE REQUEST MANAGEMENT SYSTEM
  Desktop Application (PyQt6 + Firebase)
  Version 1.0
============================================================

─────────────────────────────────────────────
  TABLE OF CONTENTS
─────────────────────────────────────────────
  1. Overview
  2. Prerequisites
  3. Firebase Setup
  4. Installation
  5. Configuration
  6. Running the App
  7. Building a Standalone EXE
  8. User Roles & Permissions
  9. Workflows
 10. Test Cases & Scenarios
 11. Troubleshooting
 12. Project Structure

─────────────────────────────────────────────
  1. OVERVIEW
─────────────────────────────────────────────

SR Manager is a multi-user desktop application for managing
Service Requests (SRs) across teams. It supports:

  • Multiple concurrent users across locations
  • Real-time synchronization (polling every 3 seconds)
  • Three role levels: Admin, Manager, Technical
  • Two SR workflows: Manager-driven and Self-created
  • Firebase Authentication + Firestore backend

─────────────────────────────────────────────
  2. PREREQUISITES
─────────────────────────────────────────────

  ✅ Python 3.10 or later
     Download: https://www.python.org/downloads/

  ✅ Internet connection (for Firebase)

  ✅ A Firebase project (free Spark plan works)

─────────────────────────────────────────────
  3. FIREBASE SETUP
─────────────────────────────────────────────

STEP 1 — Create a Firebase Project
  • Go to https://console.firebase.google.com/
  • Click "Add Project" → give it a name (e.g. "sr-manager")
  • Disable Google Analytics (optional) → Create Project

STEP 2 — Enable Authentication
  • In Firebase Console → Authentication → Get Started
  • Sign-in providers → Email/Password → Enable → Save

STEP 3 — Create Firestore Database
  • Firestore Database → Create Database
  • Choose "Start in production mode" or "test mode"
  • Select a Cloud Firestore location → Done

STEP 4 — Set Firestore Security Rules (for production)
  Paste this in Firestore → Rules:

    rules_version = '2';
    service cloud.firestore {
      match /databases/{database}/documents {
        match /users/{uid} {
          allow read: if request.auth != null;
          allow write: if request.auth != null;
        }
        match /service_requests/{srId} {
          allow read, write: if request.auth != null;
        }
      }
    }

STEP 5 — Get Your Web API Key
  • Firebase Console → Project Settings (⚙ gear icon)
  • General tab → "Your apps" → Web app (</> icon)
  • If no web app exists: click "</>" → register app
  • Copy the "apiKey" value
  • Also note your "Project ID"

STEP 6 — Create the Initial Admin User
  • Firebase Console → Authentication → Users
  • Add user: admin@yourcompany.com / Admin@123
  • Copy the UID shown
  • Firestore → service_requests collection (can be empty)
  • Firestore → users collection → Add document:
      Document ID: (paste the UID)
      Fields:
        uid        : "paste-uid-here"
        email      : "admin@yourcompany.com"
        name       : "System Admin"
        role       : "admin"
        created_at : (current timestamp as ISO string)

─────────────────────────────────────────────
  4. INSTALLATION
─────────────────────────────────────────────

  1. Open Command Prompt or PowerShell
  2. Navigate to this folder:
       cd path\to\sr_manager

  3. Install dependencies:
       pip install -r requirements.txt

─────────────────────────────────────────────
  5. CONFIGURATION
─────────────────────────────────────────────

  Open firebase_client.py in a text editor.
  Find lines 16–17 and replace the placeholders:

    FIREBASE_API_KEY    = "YOUR_FIREBASE_API_KEY"
    FIREBASE_PROJECT_ID = "YOUR_FIREBASE_PROJECT_ID"

  Example:
    FIREBASE_API_KEY    = "AIzaSyAbc123..."
    FIREBASE_PROJECT_ID = "sr-manager-12345"

  Save the file. That's all the configuration needed.

─────────────────────────────────────────────
  6. RUNNING THE APP
─────────────────────────────────────────────

  Option A — Double-click:
    run_app.bat

  Option B — Command line:
    python main.py

─────────────────────────────────────────────
  7. BUILDING A STANDALONE EXE
─────────────────────────────────────────────

  Double-click build_exe.bat

  This will:
  • Install PyInstaller if not present
  • Bundle the app into dist\SR_Manager.exe
  • The EXE does NOT require Python to be installed

  Note: Configure firebase_client.py BEFORE building.
  The Firebase credentials are baked into the executable.

─────────────────────────────────────────────
  8. USER ROLES & PERMISSIONS
─────────────────────────────────────────────

  ADMIN
  ─────
  • Create new user accounts (sets Firebase Auth + Firestore)
  • Change any user's role (admin / manager / technical)
  • View all users and all service requests
  • Full oversight of the system

  MANAGER
  ───────
  • Create Service Requests and assign to technical users
  • View all SRs with status filters
  • Re-assign SRs to different users
  • Close completed SRs
  • Monitor real-time progress

  TECHNICAL
  ─────────
  • View SRs assigned to them
  • Create self-assigned SRs (independent workflow)
  • Update SR status: Open → In Progress → Completed
  • Add progress notes and resolution details

─────────────────────────────────────────────
  9. WORKFLOWS
─────────────────────────────────────────────

  METHOD 1 — Manager-driven SR
  ─────────────────────────────
  1. Manager logs in → clicks "+ New SR"
  2. Fills title, description, selects a Technical user
  3. SR created as "manager_assigned", status: Open
  4. Technical user sees it in their dashboard within 3 sec
  5. Technical marks: In Progress → Completed
  6. Manager sees update, clicks "Close SR"

  METHOD 2 — Technical self-created SR
  ─────────────────────────────────────
  1. Technical user logs in → clicks "+ New SR"
  2. SR auto-assigned to themselves
  3. Technical updates status independently
  4. Marks as Completed
  5. Manager can monitor but does not need to act

─────────────────────────────────────────────
 10. TEST CASES
─────────────────────────────────────────────

  TEST 1 — LOGIN
  • Login with valid credentials → redirected to correct dashboard ✓
  • Login with wrong password → error message shown ✓
  • Login with unknown email → error message shown ✓

  TEST 2 — ADMIN
  • Click "Create User" → fill form → user appears in table ✓
  • Change role → click Save → role updates in Firestore ✓

  TEST 3 — MANAGER FLOW
  • Manager creates SR, assigns to Technical ✓
  • Technical's dashboard shows the SR within 3 seconds ✓

  TEST 4 — TECHNICAL FLOW
  • Technical creates SR → assigned to self ✓
  • Marks In Progress → Manager sees status change ✓
  • Marks Completed → Manager sees it ✓

  TEST 5 — STATUS UPDATE
  • Technical clicks ▶ (Start) → status turns In Progress ✓
  • Technical clicks ✅ (Complete) → status turns Completed ✓
  • Manager dashboard updates within 3 seconds ✓

  TEST 6 — MULTI-USER
  • Run app on 3 machines simultaneously ✓
  • All changes visible across sessions within 3 seconds ✓
  • No data conflicts (Firestore atomic writes) ✓

  TEST 7 — NETWORK ERROR
  • Disconnect internet → "⚠ Sync Error" shown in sidebar ✓
  • Reconnect → polling resumes automatically ✓
  • Login with no internet → clear error message ✓

─────────────────────────────────────────────
 11. TROUBLESHOOTING
─────────────────────────────────────────────

  "ModuleNotFoundError: No module named 'PyQt6'"
  → Run: pip install PyQt6

  "Login failed: INVALID_API_KEY"
  → Check FIREBASE_API_KEY in firebase_client.py

  "Your account exists in Auth but not in the database"
  → Add user document to Firestore 'users' collection
    (See Firebase Setup, Step 6)

  "No internet connection"
  → Check your network. Firebase requires internet access.

  App crashes on startup (Windows)
  → Run from command line to see error:
      python main.py

─────────────────────────────────────────────
 12. PROJECT STRUCTURE
─────────────────────────────────────────────

  sr_manager/
  ├── main.py                  Entry point, routing
  ├── firebase_client.py       Firebase Auth + Firestore REST client
  ├── requirements.txt         Python dependencies
  ├── README.txt               This file
  ├── run_app.bat              Windows launch script
  ├── build_exe.bat            PyInstaller build script
  ├── ui/
  │   ├── login.py             Login screen
  │   ├── admin_dashboard.py   Admin dashboard
  │   ├── manager_dashboard.py Manager dashboard
  │   └── technical_dashboard.py Technical dashboard
  └── utils/
      ├── auth.py              Session management, role checks
      └── helpers.py           Formatting, validation, stylesheet

─────────────────────────────────────────────
  © 2024 SR Manager — All rights reserved
─────────────────────────────────────────────
