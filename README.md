# b64

A lightweight, 100% offline React Native utility for stripping hidden metadata from images and encoding or decoding Base64 payloads directly on your device.

Built by [**Jagan Ganesh**](https://github.com/jaganganesh) under [**Mobilenaut**](https://github.com/mobilenaut) — zero network calls, zero trackers, and designed for **F-Droid**.

---

## Download

<a href="https://apps.obtainium.imranr.dev/redirect?r=obtainium://app/%7B%22id%22%3A%22io.github.mobilenaut.b64%22%2C%22url%22%3A%22https%3A%2F%2Fgithub.com%2Fmobilenaut%2Fb64%22%2C%22author%22%3A%22mobilenaut%22%2C%22name%22%3A%22b64%22%7D">
  <img src="assets/badge_obtainium.png" alt="Get it on Obtainium" height="56">
</a>

- **Obtainium (Recommended for auto-updates):** Tap the badge above, or open Obtainium → **Add App** → paste `https://github.com/mobilenaut/b64` → tap **Add**.
- **Direct APK:** Download the latest signed `.apk` from [GitHub Releases](https://github.com/mobilenaut/b64/releases).
- **F-Droid:** Inclusion request submitted ([`fdroiddata!64182`](https://gitlab.com/fdroid/fdroiddata/-/merge_requests/64182)).

### Verification

- **Package ID:** `io.github.mobilenaut.b64`
- **Signing Certificate (SHA-256):** `49b3140e7f95dce8638395fb4caa2f631d4abb5c45586263b7d93923cbb42406`

---

## Features

- **Lossless JPEG Metadata Scrubbing:** Strips `APP1` EXIF/GPS (including embedded EXIF thumbnails), `APP1` XMP edit history, `APP13` IPTC, `COM` comments, and optional `APP2–APP15` vendor segments at the byte level without re-encoding pixels.
- **PNG Metadata Chunk Scrubbing:** Removes `eXIf`, `tEXt`, `zTXt`, `iTXt`, `tIME`, and optional `iCCP`/`pHYs` chunks while preserving `IHDR`, `IDAT`, and `IEND`.
- **Pluggable Scrubber Registry:** Format handlers are registered via `registerMetadataScrubber` / `unregisterMetadataScrubber`, keeping the core parser modular and extensible.
- **UTF-8 & Binary Base64 Codec:** Pure ES6+/TypeScript Base64 encoder and decoder with whitespace normalization, 76-character line wrapping, lazy previews for large batches, and binary decode export to Session Files.
- **Session-Only RAM Storage:** Picked and scrubbed files stay in memory until you export or clear them. Temporary picker cache files on Android are deleted immediately after reading.
- **Native Android SAF & Share Sheet:** Batch file selection and export via Android's Storage Access Framework (SAF) plus native Share Sheet and clipboard integration.

---

## Privacy & F-Droid Compliance

- **Zero Network Permission in Release:** Release builds explicitly strip `android.permission.INTERNET` via `android/app/src/release/AndroidManifest.xml`.
- **No Telemetry or Proprietary SDKs:** Zero analytics, ads, crash reporters, or Google Play Services dependencies.
- **Reproducible-Friendly Gradle Config:** `dependenciesInfo` is disabled in `android/app/build.gradle` and release builds remain unsigned by default for F-Droid signing.
- See [PRIVACY.md](./PRIVACY.md) for the full policy.

---

## Project Structure

```text
b64/
├── App.tsx                          # Root tab & session state orchestration
├── index.js                         # Web & Native adapter registration entrypoint
├── fastlane/metadata/android/en-US/ # F-Droid store listing & changelogs
└── src/
    ├── app/                         # AppShell & navigation chrome
    └── shared/
        ├── components/              # NavDrawer, DonateModal, Paper UI primitives
        ├── constants/               # Support URLs & app metadata
        ├── features/                # ScrubTab, CodecTab, FilesTab, SettingsPanel
        ├── models/                  # FileAsset, Base64CodecModel, MetadataChecklistModel
        ├── services/                # JPEG/PNG scrubber, Base64 engine, Web & Native adapters
        ├── theme/                   # Warm Paper theme tokens
        └── types/                   # Shared navigation & domain types
```

---

## Local Development

**Requirements:** Node.js `>= 22.11.0`

```bash
# Install dependencies
npm install --legacy-peer-deps

# Run web preview
npm run web

# Run all quality gates (TypeScript, Oxlint, Prettier, Jest)
npm run check
```

### Available Scripts

| Script              | Description                                                  |
| :------------------ | :----------------------------------------------------------- |
| `npm run check`     | Runs `typecheck`, `lint`, `format:check`, and `test`         |
| `npm run typecheck` | Runs `tsc --noEmit`                                          |
| `npm run lint`      | Runs `oxlint` across `src`, `__tests__`, and `App.tsx`       |
| `npm run format`    | Formats source, test, JSON, and Markdown files with Prettier |
| `npm test`          | Runs all Jest unit test suites                               |
| `npm run web`       | Starts the web preview                                       |

---

## Support

**b64** is independent, open-source software with no ads, trackers, or paywalls. If it saves you time or helps protect your privacy, consider supporting development on [GitHub Sponsors](https://github.com/sponsors/jaganganesh).

- **Source:** [github.com/mobilenaut/b64](https://github.com/mobilenaut/b64)
- **Mobilenaut on Bluesky:** [@mobilenaut.bsky.social](https://bsky.app/profile/mobilenaut.bsky.social)
- **Developer:** [Jagan Ganesh](https://github.com/jaganganesh) ([@jaganganesh.bsky.social](https://bsky.app/profile/jaganganesh.bsky.social))

## License

See [LICENSE](./LICENSE) for details.
