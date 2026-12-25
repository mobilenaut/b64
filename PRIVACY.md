# Privacy Policy — b64

**Effective Date:** December 2026  
**Maintainer:** Mobilenaut (Jagan Ganesh)  
**Repository:** https://github.com/mobilenaut/b64

## 1. Local-Only Processing

**b64** processes all files, images, and Base64 text **100% locally on your device**. No files, metadata, Base64 payloads, filenames, or usage diagnostics ever leave your device.

## 2. Zero Data Collection

- We do **not** collect personal data, analytics, crash logs, advertising IDs, or telemetry.
- Release builds for Android explicitly remove the `INTERNET` permission so the app cannot make background network requests.
- We do not operate any backend servers for **b64**.

## 3. On-Device Storage & Cache

- Selected and scrubbed files are held in temporary session memory (RAM) and cleared when you remove them or close the app.
- On Android, when the system file picker creates a temporary cache copy so the app can read bytes, **b64** deletes that temporary cache file immediately after loading the bytes into memory.
- Scrubbed files are only written back to permanent storage when you explicitly choose **Export** or **Share**.

## 4. External Links

Tapping **Donate** or repository links opens your device's external web browser (for example, `https://github.com/sponsors/jaganganesh`). Any interaction on external websites is governed by their respective privacy policies.

## 5. Contact

If you have privacy or security questions, open an issue at https://github.com/mobilenaut/b64/issues.
