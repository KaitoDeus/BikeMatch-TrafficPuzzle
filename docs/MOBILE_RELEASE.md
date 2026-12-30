# Mobile Packaging & Release Guide (`v1.0.0`)

**Bike Match – Traffic Puzzle** packages cleanly for **Android** and **iOS** using **Capacitor v6** (`com.bikematch.trafficpuzzle`), bundling the built Vite `dist/` assets (all 30 levels, spritesheet, 16 vistas, audio, and Three.js showroom) inside native WebViews with `@capacitor/local-notifications` for 30-minute heart-refill reminders.

---

## 1. Local Android Build (Debug APK)

### Prerequisites
- Node.js 22+
- JDK 17 (Temurin)
- Android SDK (`platforms;android-34`, `build-tools;34.0.0`) with `ANDROID_HOME` configured

### Build Commands
```powershell
# 1) Build web bundle + sync into android/ & ios/
npm run cap:sync

# 2) Compile Android Debug APK (Windows PowerShell)
cd android
.\gradlew.bat assembleDebug --no-daemon

# Output:
# android/app/build/outputs/apk/debug/app-debug.apk
```

On macOS/Linux:
```bash
npm run cap:android
cd android && ./gradlew assembleDebug --no-daemon
```

### Signed Release APK / Play Store AAB
1. Generate a private upload keystore (NEVER commit `*.jks`/`*.keystore` or passwords):
   ```bash
   keytool -genkey -v -keystore bike-match-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
   ```
2. Open `android/` in Android Studio → **Build → Generate Signed Bundle / APK** (select `.aab` for Google Play), or pass signing properties via `android/key.properties` (gitignored).
3. Register the OAuth redirect URI `com.bikematch.trafficpuzzle://auth` inside Supabase Auth → URL Configuration.

---

## 2. iOS Build (Requires macOS + Xcode)

On a Mac with Xcode and CocoaPods installed:
```bash
npm run cap:ios
cd ios/App && pod install
npx cap open ios
```
Configure your Apple Developer Team & Signing Certificate in Xcode → **Signing & Capabilities**, then run on Simulator or archive (`Product → Archive`) for TestFlight / App Store Connect.

`ios/App/App/Info.plist` already declares:
- App Icon (`AppIcon-512@2x.png`, `1024×1024` opaque)
- `CFBundleURLTypes` deep-link scheme `com.bikematch.trafficpuzzle`
- `ITSAppUsesNonExemptEncryption = false`

---

## 3. Cloud Mobile CI (`.github/workflows/mobile-build.yml`)

Triggered automatically on Git tags (`v*`) or manually via **Actions → Mobile Build (Android & iOS) → Run workflow**:
- **Android Debug APK:** `bikematch-android-debug-apk` (`ubuntu-latest`, Java 17)
- **iOS Simulator Archive (unsigned):** `bikematch-ios-simulator-app` (`macos-latest`, Xcode)

Download artifacts via GitHub UI or:
```bash
gh run download <run-id> -n bikematch-android-debug-apk -D ./dist-mobile
```

---

## 4. Store Submission Checklist
- Privacy Policy: `https://bikematch-trafficpuzzle.vercel.app/privacy.html`
- Terms of Service: `https://bikematch-trafficpuzzle.vercel.app/terms.html`
- Adaptive launcher icons (`mdpi`..`xxxhdpi`), notification icon (`ic_stat_bike.png`), PWA PNG icons (`192×192`, `512×512`), and iOS `1024×1024` App Store icon generated via `node scripts/generate-mobile-icons.mjs`.
- Optional future store upgrades: AdMob (`@capacitor-community/admob`), RevenueCat (`@revenuecat/purchases-capacitor`), and crash reporting (Sentry).
