# SIMBPOPP YPM - Firebase Hosting Guide

## 📝 Overview

This guide explains how to host SIMBPOPP YPM on Firebase Hosting. The application is already configured with Firebase, but the build step needs to be completed before deployment.

## ✅ Current Status

### What's Already Done:
- ✅ Firebase project `simbpopp-ypm` created and configured
- ✅ `.env` file with Firebase credentials
- ✅ Firebase SDK integrated in `src/lib/firebase.ts`
- ✅ Authentication setup (email/password + Google)
- ✅ Firebase project aliased to local directory
- ✅ `firebase.json` configured for Hosting

### What Needs to be Built:
- ⚠️ **Build the React app** - creates the `dist` folder
- ⚠️ **Deploy to Firebase Hosting** - publishes the site

## 🔧 Step 1: Build the Application

Run the build command to create the production `dist` folder:

```powershell
npm run build
```

or

```powershell
npx vite build
```

### Expected Output:
The build will create a `dist/` directory containing:
- `index.html` - Entry point
- `assets/` - JavaScript and CSS files
- Other static assets

### If Build Fails:
Check for any TypeScript or Vite errors in the console. Common issues:
- Missing dependencies
- Import/export errors
- Configuration issues

## 🚀 Step 2: Deploy to Firebase Hosting

After the build completes, deploy to Firebase:

```powershell
firebase deploy --only hosting
```

or specify the public directory:

```powershell
firebase deploy --only hosting --public dist
```

### Firebase CLI Setup (if not already done):

```powershell
# Login to Firebase (first time only)
firebase login

# Set the project (if not already set)
firebase use simbpopp-ypm

# Initialize the project (if needed)
firebase init hosting
```

## 📋 Firebase Configuration

### firebase.json (Already Configured):
```json
{
  "hosting": {
    "public": "dist",
    "ignore": [
      "firebase.json",
      "**/.*",
      "**/node_modules/**"
    ],
    "rewrites": [
      {
        "source": "**",
        "destination": "/index.html"
      }
    ]
  }
}
```

### Key Settings:
- `public`: `dist` folder (created by build)
- `rewrites`: SPA routing - all routes redirect to `index.html`
- This allows React Router to work properly

## 🌐 Access After Deployment

### URL Format:
```
https://PROJECT_ID.web.app
```
or
```
https://PROJECT_ID.firebaseapp.com
```

For project `simbpopp-ypm`:
- `https://simbpopp-ypm.web.app`
- `https://simbpopp-ypm.firebaseapp.com`

## 🔐 Post-Deployment Checklist

### 1. Verify Deployment
- Visit the Firebase URL
- Confirm the app loads correctly
- Test navigation between pages
- Check authentication functionality

### 2. Test Authentication
- Login with operator credentials
- Test role-based access
- Verify Google OAuth if configured

### 3. Verify Data Persistence
- In demo mode: data stays in browser localStorage
- In Firebase mode: data syncs to Cloud Firestore (if configured)

### 3. Check Firebase Features
- ✅ Hosting: App is live
- ✅ Firestore: Database sync (if configured)
- ✅ Authentication: User login/logout
- ✅ Storage: Document uploads (if configured)

## 🛠️ Troubleshooting

### Common Issues:

**1. "Directory 'dist' for Hosting does not exist"**
- Solution: Run `npm run build` first
- Ensure build completes without errors

**2. App shows blank page or 404**
- Solution: Check Firebase Hosting rewrites are configured
- Ensure `index.html` is in the public directory

**3. Authentication not working**
- Solution: Verify Firebase Auth is enabled in Console
- Check that `.env` has correct Firebase config

**4. Role-based access not functioning**
- Solution: Verify Firebase Auth custom claims or rules
- Check that user roles are properly set in Firestore

**5. CSV export not working after deploy**
- Solution: Ensure static files are served correctly
- Check that the app serves from the correct base URL

### Error Solutions:

**Build Errors:**
- Run `npm install` if dependencies are missing
- Check TypeScript errors in `tsconfig.json`
- Verify all imports are correct

**Deployment Errors:**
- Ensure you're logged into Firebase CLI: `firebase login`
- Ensure project is set: `firebase use simbpopp-ypm`
- Check Firebase Console for any configuration issues

## 📞 Need Help?

### Firebase Console:
- Visit: https://console.firebase.google.com
- Project: `simbpopp-ypm`
- Navigate to: Hosting, Authentication, Firestore, Storage

### Firebase CLI Help:
```powershell
firebase help
firebase help deploy
firebase help hosting
```

### Common Commands:
```powershell
# Check current project
firebase projects:list

# Set project
firebase use simbpopp-ypm

# Login
firebase login

# Deploy hosting only
firebase deploy --only hosting

# Full deploy
firebase deploy
```

## 📝 Notes

### Demo vs Firebase Mode:

**Demo Mode (Current):**
- App works at `http://localhost:5173`
- Data stored in browser localStorage
- No Firebase setup required
- All features functional

**Firebase Mode (After Deploy):**
- App live at `https://simbpopp-ypm.web.app`
- Data syncs to Cloud Firestore
- Multi-user support
- Requires proper Auth and Firestore setup

### Security Rules Recommendation:

Set up Firestore Security Rules in `firestore.rules`:

```javascript
service cloudfirestore {
  match /databases/{database}/documents {
    // Allow authenticated users to read/write their data
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

### Environment Variables:

Ensure `.env` has these variables:
```
VITE_FIREBASE_API_KEY=AIzaSyDudKTZUICqi87GYLyAJnwOnnd54aUED4U
VITE_FIREBASE_AUTH_DOMAIN=simbpopp-ypm.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=simbpopp-ypm
VITE_FIREBASE_STORAGE_BUCKET=simbpopp-ypm.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=521165874052
VITE_FIREBASE_APP_ID=1:521165874052:web:829c03505af066893a33d1
VITE_FIREBASE_MEASUREMENT_ID=G-QGMFNXSTQ6
```

---

## ✅ Summary

**Current Status:** Application is fully functional in demo mode at `http://localhost:5173`

**Next Steps for Firebase Hosting:**
1. Run `npm run build` to create `dist/` folder
2. Run `firebase deploy --only hosting` to deploy
3. Visit `https://simbpopp-ypm.web.app` to access the hosted app
4. Configure Firestore and Authentication in Firebase Console if needed

**The application is ready for Firebase hosting - all configuration is complete, just needs the build step.**