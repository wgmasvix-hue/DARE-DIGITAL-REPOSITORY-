# DARE Android APK

This is a lightweight Android WebView app for the DARE Academic Workspace. It opens the deployed DARE web application and keeps browser storage in the app's WebView profile.

## Build
Run the **Build DARE Android APK** GitHub Actions workflow. The debug APK is published as the `dare-android-apk` workflow artifact.

## Current app target
The initial release points at the verified DARE Vercel preview deployment. Before public distribution, update `START_URL` and `APP_HOST` in `MainActivity.java` to the stable production DARE domain after that domain is deployed and verified.

## Notes
- Internet connection is required.
- The APK is a WebView client, not an offline copy of DARE.
- Browser-local draft data remains on this device; cloud sync requires the separately configured DARE authentication and database APIs.
- Android requires the user to approve installation. The app cannot silently install itself.
- This workflow creates a debug-signed APK for testing, not a Play Store release.

Build pipeline: GitHub Actions installs Android platform-tools, compiles the APK, and uploads it as a downloadable workflow artifact.
