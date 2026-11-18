# Mahalaxmi Billing System

> **Mahalaxmi Electric & Electronics** — Complete Billing & Inventory Management System

[![Release](https://img.shields.io/github/v/release/Harshpatel1131/MAHALAXMI-ELECTRIC---ELECTRONICS-APPLICATION?label=Latest%20Release)](https://github.com/Harshpatel1131/MAHALAXMI-ELECTRIC---ELECTRONICS-APPLICATION/releases/latest)
[![License](https://img.shields.io/badge/license-Private-red.svg)](#)

---

## 📥 Download & Install

### For Shop PC — Quick Install

1. Go to the **[Latest Release Page](https://github.com/Harshpatel1131/MAHALAXMI-ELECTRIC---ELECTRONICS-APPLICATION/releases/latest)**
2. Click **`Mahalaxmi Billing Setup 1.0.0.exe`** to download
3. Run the installer — click **Next → Install → Finish**
4. A shortcut **"Mahalaxmi Billing"** will appear on your Desktop
5. Double-click to open — it starts automatically!

> **First launch takes 20–30 seconds** to start all services. A loading screen will appear.

### Auto-Update
When a new version is released, the app will notify you on startup and offer to download & install automatically.

---

## 🖥️ Features

- 📋 **Billing & Invoicing** — GST-compliant invoices (MEE/2026-27/XXXXX format)
- 📦 **Inventory Management** — Real-time stock tracking with low-stock alerts
- 👥 **Customer Management** — Customer profiles with payment history
- 🏭 **Supplier & Purchases** — Purchase orders and supplier management
- 💰 **Payment Collection** — Track payments, outstanding dues
- 📊 **Reports & Analytics** — Sales summary, profit margin, GST reports
- 🔄 **Returns & Credit Notes** — Full return management with stock restock
- 🛡️ **Warranty Management** — Product warranty tracking
- 💸 **Expense Tracking** — Business expense management
- 🔔 **Notifications** — Low stock and payment reminders

---

## 🔐 Default Login

| Field | Value |
|-------|-------|
| Email | `admin@mahalaxmi.com` |
| Password | `admin123` |

> Change your password after first login!

---

## 🛠️ For Developers — Running from Source

### Prerequisites
- Node.js 18+
- MongoDB 7.x (Community Server)
- npm

### Setup

```bash
# 1. Clone the repository
git clone https://github.com/Harshpatel1131/MAHALAXMI-ELECTRIC---ELECTRONICS-APPLICATION.git
cd mahalaxmi-billing

# 2. Start MongoDB (ReplicaSet on port 27018)
mongod --port 27018 --dbpath ./backend/scratch/mongodb_data --replSet rs0

# 3. Install and start backend
cd backend
npm install
npm run build
node dist/src/main

# 4. Install and start frontend (new terminal)
cd ../frontend
npm install
npm run dev
```

App opens at http://localhost:3000

### Build EXE

```bash
# Install Electron deps
npm install

# Set GitHub token for publishing
$env:GH_TOKEN = "your_github_pat_here"

# Build and publish to GitHub releases
npm run build:win
```

---

## 📁 Project Structure

```
mahalaxmi-billing/
├── backend/          # NestJS API server (port 3001)
│   ├── src/
│   │   ├── auth/
│   │   ├── billing/
│   │   ├── payments/
│   │   ├── returns/
│   │   ├── reports/
│   │   └── ...
│   └── prisma/
├── frontend/         # Next.js web app (port 3000)
│   ├── app/
│   │   └── dashboard/
│   └── components/
├── electron/         # Electron wrapper for desktop app
│   ├── main.js
│   └── splash.html
└── package.json      # Root — Electron build config
```

---

## 📞 Support

**Mahalaxmi Electric & Electronics**  
📧 mahalaxmielectricelectronics@gmail.com
