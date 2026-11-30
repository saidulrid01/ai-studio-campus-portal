# AFMC Mobile App & Hostinger Deployment Guide

## 1. Hostinger File Manager (`public_html`) — No `npm` Needed!
Because `next.config.mjs` uses `output: 'export'`, running `npm run build` generates a pure static `out/` folder.
1. Compress the contents inside `out/` (so `index.html` is at root).
2. Upload to Hostinger **File Manager -> `public_html/`** and extract.
3. Your site will open directly on your domain (no `npm` required on shared hosting).

## 2. Hostinger MySQL Database + Full API Routes
1. In Hostinger **hPanel -> Databases -> Management**, create a MySQL database.
2. Open **phpMyAdmin** and import `database/hostinger_mysql_schema.sql`.
3. Copy `backend-api-template/api/` into `src/app/api/` on a Node.js-enabled Next.js host (Hostinger VPS / Hostinger Node.js App / Vercel) and set the `MYSQL_*` credentials from `.env.example`.
4. In the AFMC mobile app (`Admin -> Connect`), enter your live API URL so the Android app and Website share the same database.

## 3. Convert to Installable Android `.apk` File
1. The native Android project is already generated in the `android/` folder.
2. Install **Android Studio** and open `CampusPortal/android`.
3. Wait for Gradle sync, then click **Build -> Build Bundle(s) / APK(s) -> Build APK(s)**.
4. Install the generated `app-debug.apk` on any Android phone.

## 4. Connect Local Fingerprint Scanners
- Configure your local campus scanner bridge (USB/LAN SDK service) to POST `{ "studentId": "AFMC-26-001", "scannerId": "GATE-01" }` to `POST /api/hardware/fingerprint-checkin`.
- Or set your local scanner bridge URL in `Admin -> Connect`.
