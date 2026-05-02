# 🚀 Post-Sales Team Management System

A full-stack **MERN** application for managing post-sales service requests, activity logging, Outlook email automation, and WhatsApp daily reports.

**Built for:** · Post-Sales Team

---

## 📋 Table of Contents

1. [Features](#features)
2. [Tech Stack](#tech-stack)
3. [Folder Structure](#folder-structure)
4. [Quick Start (Local Dev)](#quick-start)
5. [Environment Variables](#environment-variables)
6. [Microsoft Graph API Setup](#microsoft-graph-api-setup)
7. [WhatsApp Bot Setup](#whatsapp-bot-setup)
8. [Docker Deployment](#docker-deployment)
9. [GitHub Setup](#github-setup)
10. [API Reference](#api-reference)
11. [Default Credentials](#default-credentials)

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| 🔐 **Auth** | JWT + HTTP-only cookies, role-based (Admin / Technician) |
| 📋 **SR Management** | Full CRUD, auto-generated SR numbers, status workflow |
| 📝 **Activity Logging** | Per-SR activity logs with time tracking |
| 📧 **Outlook Email** | Auto-draft professional SR completion emails via Microsoft Graph API |
| 📱 **WhatsApp Reports** | EOD automated reports sent to group via whatsapp-web.js |
| 📊 **Dashboard** | Charts, technician performance, KPI stats |
| 📤 **Excel Export** | Export SRs and activities to XLSX/CSV |
| 🔑 **Password Reset** | Self-service password reset per user |
| 🐳 **Docker Ready** | Full docker-compose stack |

---

## 🛠 Tech Stack

```
Backend:  Node.js + Express.js + Mongoose (MongoDB)
Frontend: React 18 + Vite + Tailwind CSS + TanStack Query + React Router v6
Auth:     JWT + bcrypt + HTTP-only cookies
Email:    Microsoft Graph API (msal-node)
WhatsApp: whatsapp-web.js + puppeteer
Export:   xlsx package
Charts:   Recharts
```

---

## 📁 Folder Structure

```
postsales-app/
├── backend/
│   ├── config/
│   │   └── database.js          # MongoDB connection
│   ├── controllers/
│   │   ├── authController.js    # Login, logout, password reset
│   │   ├── userController.js    # User CRUD
│   │   ├── srController.js      # SR CRUD + completion + email
│   │   ├── activityController.js # Activity logs + WhatsApp report
│   │   └── exportController.js  # Excel/CSV export
│   ├── middleware/
│   │   ├── auth.js              # JWT authenticate + authorize
│   │   └── errorHandler.js      # Global error handler
│   ├── models/
│   │   ├── User.js              # User schema
│   │   ├── SR.js                # Service Request schema
│   │   └── ActivityLog.js       # Activity log schema
│   ├── routes/
│   │   ├── auth.js
│   │   ├── users.js
│   │   ├── sr.js
│   │   ├── activities.js
│   │   ├── export.js
│   │   └── whatsapp.js
│   ├── utils/
│   │   ├── emailTemplates.js    # SR completion HTML email
│   │   ├── microsoftGraph.js    # Microsoft Graph API client
│   │   ├── whatsappBot.js       # WhatsApp bot (whatsapp-web.js)
│   │   ├── whatsappTemplates.js # EOD report formatter
│   │   └── excelSync.js         # CSV/Excel export utilities
│   ├── .env.example
│   ├── Dockerfile
│   ├── package.json
│   └── server.js                # Express app entry point
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   ├── client.js        # Axios instance
│   │   │   └── index.js         # All API functions
│   │   ├── components/
│   │   │   └── common/
│   │   │       └── AppLayout.jsx # Sidebar + navigation
│   │   ├── pages/
│   │   │   ├── LoginPage.jsx
│   │   │   ├── DashboardPage.jsx
│   │   │   ├── SRListPage.jsx
│   │   │   ├── SRCreatePage.jsx
│   │   │   ├── SRDetailPage.jsx
│   │   │   ├── ActivitiesPage.jsx
│   │   │   ├── DailyReportPage.jsx
│   │   │   ├── UsersPage.jsx
│   │   │   ├── ProfilePage.jsx
│   │   │   ├── ForgotPasswordPage.jsx
│   │   │   └── ResetPasswordPage.jsx
│   │   ├── store/
│   │   │   └── AuthContext.jsx  # Global auth state
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
│
├── .github/
│   └── workflows/
│       └── ci.yml               # GitHub Actions CI
├── docker-compose.yml
├── .gitignore
└── README.md
```

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- Node.js 18+ 
- MongoDB (local or Atlas)
- Git

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/postsales-management.git
cd postsales-management
```

### 2. Install all dependencies

```bash
npm run install:all
```

Or individually:
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 3. Configure environment variables

```bash
cd backend
cp .env.example .env
# Edit .env with your values (see Environment Variables section)
```

### 4. Create admin user (first-time setup)

```bash
cd backend
node scripts/seed.js
```

This creates:
- Admin: `admin@postsales.com` / `Admin@123`
- Sample technician accounts

### 5. Start development servers

```bash
# From root (runs both frontend + backend)
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:5000/api
- Health check: http://localhost:5000/api/health

---

## ⚙️ Environment Variables

### Backend (`backend/.env`)

```env
# Server
PORT=5000
NODE_ENV=development

# MongoDB
MONGODB_URI=mongodb://localhost:27017/postsales_db

# JWT (use a strong random string, min 32 chars)
JWT_SECRET=change_this_to_a_very_long_random_secret_key_min_32_chars
JWT_EXPIRES_IN=7d

# Frontend URL (for CORS)
FRONTEND_URL=http://localhost:5173

# Microsoft Graph API
MICROSOFT_CLIENT_ID=your_azure_app_client_id
MICROSOFT_CLIENT_SECRET=your_azure_app_client_secret
MICROSOFT_TENANT_ID=your_azure_tenant_id
MICROSOFT_REDIRECT_URI=http://localhost:5000/api/auth/microsoft/callback

# Email settings
SR_EMAIL_FROM=support@sks3d.com
SR_COMPANY_NAME=Dtech 360 Innovation Pvt Ltd

# WhatsApp
WHATSAPP_SESSION_PATH=./whatsapp-session
WHATSAPP_GROUP_NAME=post-sales activity

# File exports
EXPORTS_PATH=./exports
```

---

## 📧 Microsoft Graph API Setup

To enable automatic Outlook email drafts when SRs are completed, you need to register an Azure AD application.

### Step 1: Create Azure App Registration

1. Go to [Azure Portal](https://portal.azure.com) → **Azure Active Directory** → **App registrations**
2. Click **New registration**
3. Set:
   - Name: `PostSales Management System`
   - Supported account types: **Single tenant** (your org only)
   - Redirect URI: `http://localhost:5000/api/auth/microsoft/callback` (Web)
4. Click **Register**

### Step 2: Note your credentials

From the **Overview** page, copy:
- **Application (client) ID** → `MICROSOFT_CLIENT_ID`
- **Directory (tenant) ID** → `MICROSOFT_TENANT_ID`

### Step 3: Create client secret

1. Go to **Certificates & secrets** → **New client secret**
2. Set description and expiry (24 months recommended)
3. Copy the **Value** immediately → `MICROSOFT_CLIENT_SECRET`
   > ⚠️ You can only see this once!

### Step 4: Add API Permissions

1. Go to **API permissions** → **Add a permission** → **Microsoft Graph**
2. Choose **Application permissions** (for server-to-server):
   - `Mail.ReadWrite`
   - `Mail.Send`
3. Click **Grant admin consent** ✅

### Step 5: Update .env

```env
MICROSOFT_CLIENT_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
MICROSOFT_CLIENT_SECRET=your~secret~value~here
MICROSOFT_TENANT_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
```

### How it works

When a technician marks an SR as Completed:
1. The system generates a professional HTML email using the SR template
2. It creates a **draft** in the technician's Outlook mailbox
3. The technician receives a link to the draft and can review/send it

> 💡 **Safety First**: The system creates a DRAFT (not auto-send) so technicians can review before sending.

---

## 📱 WhatsApp Bot Setup

The system uses `whatsapp-web.js` to automate the daily EOD report to the "post-sales activity" group.

### Step 1: Install WhatsApp dependencies

```bash
cd backend
npm install whatsapp-web.js qrcode-terminal
```

> ⚠️ These are NOT included by default due to their large size (~500MB with Chromium).
> Install them only on the server that will run the bot.

### Step 2: First-time QR scan

1. Start the backend: `npm run dev`
2. In the terminal, you'll see a QR code printed (ASCII art)
3. Open WhatsApp on your phone → **Linked Devices** → **Link a Device**
4. Scan the QR code
5. The bot will show: `✅ WhatsApp bot is ready!`

The session is saved in `./whatsapp-session/` and persists across restarts.

### Step 3: Make sure the bot is in the group

- The WhatsApp account you linked must be a **member** of the `"post-sales activity"` group
- The group name must match exactly (case-insensitive): `WHATSAPP_GROUP_NAME=post-sales activity`

### Daily Report Format

When a technician clicks **Send Daily Report**, the system sends:

```
*Rahul Gupta*
30/04/2026

1. Installed 1 more license out of 4 licenses (HFCL - shantha ji)
2. Follow up with some customers regarding pending cloud activation
3. Learning CSWP - Drawing

*Total no. of issues received* - 3
*Total no. of issues resolved* - 2
*No. of issues pending* - 1
```

### If WhatsApp bot fails

- The report preview is always shown on the **Daily Report** page
- Click **Copy** to manually paste into WhatsApp
- Check admin panel: **Settings → WhatsApp Status** to see if bot is connected

---

## 🐳 Docker Deployment

### Prerequisites
- Docker 24+
- Docker Compose v2+

### 1. Create `.env` for Docker

```bash
cp .env.example .env
# Edit values
```

Key Docker-specific values:
```env
NODE_ENV=production
FRONTEND_URL=http://your-server-ip-or-domain
MONGO_ROOT_PASSWORD=your_strong_mongo_password
JWT_SECRET=your_very_long_jwt_secret_here
```

### 2. Build and start

```bash
docker-compose up --build -d
```

### 3. Check logs

```bash
docker-compose logs -f backend   # Backend logs
docker-compose logs -f mongodb   # MongoDB logs
```

### 4. WhatsApp QR in Docker

```bash
docker-compose logs backend  # QR code will appear here on first start
```

### 5. Stop

```bash
docker-compose down
```

---

## 🐙 GitHub Setup

### Initialize and push

```bash
cd postsales-app

# Initialize git
git init
git add .
git commit -m "feat: initial commit - Post-Sales Management System"

# Create repo on GitHub (via CLI or web)
gh repo create postsales-management --private --source=. --push

# OR manually:
git remote add origin https://github.com/YOUR_USERNAME/postsales-management.git
git branch -M main
git push -u origin main
```

### GitHub Secrets (for CI/CD)

If you want the CI pipeline to deploy, add these in **Settings → Secrets → Actions**:

| Secret | Value |
|--------|-------|
| `JWT_SECRET` | Your JWT secret |
| `MONGODB_URI` | Your production MongoDB URI |
| `MICROSOFT_CLIENT_ID` | Azure client ID |
| `MICROSOFT_CLIENT_SECRET` | Azure client secret |
| `MICROSOFT_TENANT_ID` | Azure tenant ID |

### Branch Strategy

```
main     → Production (protected)
develop  → Development
feature/ → Feature branches
```

---

## 📡 API Reference

### Auth
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/auth/login` | Login | Public |
| POST | `/api/auth/logout` | Logout | All |
| GET | `/api/auth/me` | Get current user | All |
| PUT | `/api/auth/change-password` | Change password | All |
| POST | `/api/auth/forgot-password` | Request reset | Public |
| POST | `/api/auth/reset-password/:token` | Reset password | Public |

### Users
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/users` | List all users | Admin |
| GET | `/api/users/technicians` | List technicians | All |
| POST | `/api/users` | Create user | Admin |
| PUT | `/api/users/:id` | Update user | Admin/Self |
| DELETE | `/api/users/:id` | Deactivate user | Admin |

### Service Requests
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/sr` | List SRs (filtered by role) | All |
| POST | `/api/sr` | Create SR | Admin |
| GET | `/api/sr/:id` | Get SR + activity logs | All |
| PUT | `/api/sr/:id` | Update SR | All |
| POST | `/api/sr/:id/complete` | Complete SR + email | All |
| DELETE | `/api/sr/:id` | Delete SR | Admin |
| GET | `/api/sr/dashboard/stats` | Dashboard stats | Admin |

### Activities
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/activities` | List activities | All |
| POST | `/api/activities` | Log activity | All |
| PUT | `/api/activities/:id` | Update activity | All |
| DELETE | `/api/activities/:id` | Delete activity | All |
| GET | `/api/activities/daily-preview` | Preview EOD report | All |
| POST | `/api/activities/send-daily-report` | Send WhatsApp report | All |

### Export
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/export/srs?format=xlsx` | Export SRs | Admin |
| GET | `/api/export/activities?format=xlsx` | Export activities | Admin |
| GET | `/api/export/daily` | Today's report | Admin |

---

## 🔑 Default Credentials

After running the seed script:

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@postsales.com | Admin@123 |
| Technician | rahul@postsales.com | Tech@123 |

> ⚠️ **Change all default passwords immediately after first login!**

---

## 📈 SR Number Format

SR numbers are auto-generated:
```
SR-YYYYMMDD-NNN
Example: SR-20260501-001
```

- Date is the creation date
- NNN is the daily sequence number (resets each day)

---

## 🔒 Security Notes

- JWT tokens stored in **HTTP-only cookies** (not localStorage)
- Passwords hashed with **bcrypt** (salt rounds: 12)
- Rate limiting on all API routes (100 req/15min, 20 on login)
- **Never commit `.env` files** — they're in `.gitignore`
- WhatsApp session data contains auth tokens — store securely
- Microsoft client secret should be rotated regularly

---

## 🆘 Troubleshooting

### MongoDB connection fails
```bash
# Check if MongoDB is running
sudo systemctl status mongod
# Or start it
sudo systemctl start mongod
```

### WhatsApp QR not appearing
```bash
# Make sure whatsapp-web.js is installed
cd backend && npm install whatsapp-web.js qrcode-terminal
# Check if puppeteer can find Chromium
node -e "import('whatsapp-web.js').then(m => console.log('OK'))"
```

### Microsoft Graph email not working
1. Verify all 3 env vars are set correctly
2. Confirm admin consent was granted in Azure Portal
3. Check the technician's email matches their Azure AD UPN
4. Look for errors in backend console logs

### Excel export fails
```bash
cd backend && npm install xlsx
```

---

## 📝 License

Private — Dtech 360 Innovation Pvt Ltd · All rights reserved.
