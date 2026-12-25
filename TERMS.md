# Terms of Use — b64

**Effective Date:** December 2026  
**Maintainer:** Mobilenaut (Jagan Ganesh)  
**Repository:** https://github.com/mobilenaut/b64

## 1. Acceptance of Terms

By downloading, building, or using **b64**, you agree to these Terms of Use and the open-source license included in the repository's [LICENSE](./LICENSE) file.

## 2. Open-Source License

**b64** is free and open-source software. Your rights to use, study, modify, and redistribute the source code or compiled builds are governed by the [LICENSE](./LICENSE) file in this repository.

## 3. Local-Only Operation & User Responsibility

- **b64** runs 100% locally on your device without backend servers or cloud storage.
- You are solely responsible for maintaining backups of your original files. Session files are stored in temporary memory (RAM) and are cleared when you remove them or close the app.
- **Verify Before Sharing:** While **b64** strips supported JPEG (`APP1` EXIF/XMP, `APP13` IPTC, `COM`, and optional vendor segments) and PNG (`eXIf`, `tEXt`, `zTXt`, `iTXt`, `tIME`, and optional `iCCP`/`pHYs`) metadata at the byte level, unsupported formats pass through unmodified. For high-risk or sensitive workflows, always inspect exported files before sharing.

## 4. Distribution & Builds

- Official F-Droid builds are compiled and signed by F-Droid from this public source repository.
- Release artifacts published directly on GitHub Releases may be unsigned for verification or F-Droid reproducibility. You are responsible for verifying downloads before installation.

## 5. No Warranty & Limitation of Liability

**b64** is provided **"AS IS"**, without warranty of any kind, express or implied, including but not limited to merchantability, fitness for a particular purpose, or non-infringement. In no event shall the maintainer or contributors be liable for any claim, data loss, metadata leakage, or other damages arising from the use of the software.

## 6. External Links

Links to external sites (such as GitHub or GitHub Sponsors) open in your device's browser and are governed by those third-party services' terms and privacy policies.

## 7. Contact

Questions or issues regarding these terms can be raised at https://github.com/mobilenaut/b64/issues.
