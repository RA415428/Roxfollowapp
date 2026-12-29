import os
import subprocess
import sys

BASE = os.path.expanduser("~/myapp/instaboost-app")

JUNK_FILES = ["--short -- \\", ".devx/memory.md", ".firebaserc.before-roxy-only", ".firebaserc.before-roxy-only-20261025-000600", ".fix4-backup-20261106-003727/App.tsx.bak", ".fix4-backup-20261106-003727/LoadingScreen.tsx.bak", ".fix4-backup-20261106-003727/authService.ts.bak", ".fix4-backup-20261106-003727/index.ts.bak", ".fix4-backup-20261106-003727/storage.ts.bak", ".github/workflows/android.yml.before-fixed-keystore", "android/app/debug.keystore", "android/app/src/main/java/com/roxfollow/app/MainActivity.java.backup", "android/app/src/main/java/com/roxfollow/app/MainActivity.java.before-native-loader", "android/app/src/main/java/com/roxfollow/app/MainActivity.java.before-remove-second-splash", "android/app/src/main/java/com/roxfollow/app/UnityAdsPlugin.java.banner-debug-backup", "android/app/src/main/java/com/roxfollow/app/UnityAdsPlugin.java.before-banner-fix-20261023-001410", "android/app/src/main/java/com/roxfollow/app/UnityAdsPlugin.java.before-recovery", "android/app/src/main/java/com/roxfollow/app/UnityAdsPlugin.java.before-toast-fix-20261023-002227", "android/app/src/main/java/com/roxfollow/app/UnityAdsPlugin.java.diagnostic-20261021-233456", "android/app/src/main/java/com/roxfollow/app/UnityAdsPlugin.java.scroll-backup-20261022-231606", "android/app/src/main/java/com/roxfollow/app/UnityAdsPlugin.java.visibility-backup-20261022-224446", "android/variables.gradle.google-login-backup", "creen and animate logo loader\" || exit 1", "eId|firestoreDatabaseId|initializeApp|initializeFirestore|getFirestore' || true", "firebase-applet-config.json.backup-20261024-231503", "firebase-applet-config.json.backup-roxyefollow-20261024-231938", "firebase-applet-config.json.before-roxyefollow-20261024-232131", "fix21.py", "howBanner|onBannerFailedToLoad|onBannerLoaded|timed out|not initialized|Log\\.\" ", "sage in app\" || exit 1", "server.ts.backup-orders-20261108-234507", "server.ts.before-admin-status-lock-20261101-212007", "server.ts.before-server-admin-lock-final", "server.ts.before_slow_network_fix", "server.ts.coin-fix-backup", "src/App.tsx.bak_1794120403", "src/App.tsx.before-admin-status-lock-20261101-212007", "src/App.tsx.before-internet-retry-20261025-003904", "src/App.tsx.before-loading-order-20261025-004134", "src/App.tsx.before-login-gate-fix", "src/App.tsx.before-remove-custom-splash", "src/App.tsx.before-splash-fix", "src/App.tsx.before-stable-internet-20261025-004605", "src/App.tsx.before-startup-internet-20261025-003712", "src/App.tsx.broken-recovery-20261025-004312", "src/App.tsx.coin-fix-backup", "src/components/Admin/AdminOrders.tsx.before-admin-status-lock-20261101-212007", "src/components/Admin/AdminOrders.tsx.before-lock-20261108-112801", "src/components/Admin/AdminOrders.tsx.before-orders-safety-fix", "src/components/Admin/AdminOrders.tsx.before-polling-20261029-215936", "src/components/Admin/AdminOrders.tsx.before-refund-final-20261108-113931", "src/components/Admin/AdminOrders.tsx.before-refund-lock-20261108-112911", "src/components/UnityBannerAd.tsx.banner-retry-backup", "src/components/UnityBannerAd.tsx.before-anchor-position-fix-20261023-225252", "src/components/UnityBannerAd.tsx.before-overlap-fix-20261025-000559", "src/components/UnityBannerAd.tsx.before-recovery", "src/components/UnityBannerAd.tsx.before-scroll-container-fix-20261023-224825", "src/components/UnityBannerAd.tsx.before-smooth-scroll", "src/components/UnityBannerAd.tsx.before-toast-fix-20261023-002227", "src/components/UnityBannerAd.tsx.delay-backup-20261021-234215", "src/components/UnityBannerAd.tsx.scroll-backup-20261022-231606", "src/lib/firebase.ts.before_slow_network_fix", "src/main.tsx.before-error-diagnostic", "src/screens/LoadingScreen.tsx.before-internet-fix", "src/screens/LoadingScreen.tsx.before-splash-fix", "src/screens/LoadingScreen.tsx.before-stable-internet-20261025-004605", "src/screens/LoadingScreen.tsx.before-startup-internet-20261025-003712", "src/screens/LoginScreen.tsx.before-google-button-20261023-231535", "src/utils/authService.ts.backup-google-20261024-005306", "src/utils/authService.ts.bak_1794120403", "src/utils/authService.ts.before-google-sync-fix-20261024-002557", "src/utils/authService.ts.before-google-user-fix-20261024-001738", "src/utils/authService.ts.before-native-google-fix-20261024-224620", "src/utils/authService.ts.google-login-backup", "src/utils/nativeAds.ts.backup-20261021-223150", "src/utils/nativeAds.ts.before-banner-fix-20261023-001410", "src/utils/nativeAds.ts.diagnostic-20261021-233456", "src/utils/storage.ts.backup-orders-loop-20261108-235807", "src/utils/storage.ts.bak_1794120403", "src/utils/storage.ts.before-admin-status-lock-20261101-212007", "src/utils/storage.ts.before-config-sync-fix-20261028-224159", "src/utils/storage.ts.before-order-merge-20261029-224154", "src/utils/storage.ts.before-order-status-fix-20261029-215530", "src/utils/storage.ts.before-wallet-guard-20261106-005135", "src/utils/storage.ts.before_slow_network_fix", "src/utils/storage.ts.coin-fix-backup", "t native splash icon transition\"", "taged change in UnityAdsPlugin.java; nothing to commit.\"", "tatus --short", "tatus sync merge priority\" || exit 1"]

GITIGNORE_ADDITIONS = """
# --- added by fix23_cleanup.py: stop stray backup/scratch files from ever being tracked again ---
*.bak
*.bak_*
*.backup
*.backup-*
*before-*
*before_*
*-backup
*-backup-*
.fix4-backup-*/
.devx/
android/app/debug.keystore
"""

def run(args, cwd=BASE):
    r = subprocess.run(args, cwd=cwd, capture_output=True, text=True)
    return r

def main():
    if not os.path.isdir(os.path.join(BASE, ".git")):
        print(f"ERROR: {BASE} is not a git repo. Aborting.")
        sys.exit(1)

    # 1. Untrack each junk file (keeps the file on disk, just removes it from git).
    removed = []
    missing = []
    chunk_size = 20
    for i in range(0, len(JUNK_FILES), chunk_size):
        chunk = JUNK_FILES[i:i+chunk_size]
        r = run(["git", "rm", "--cached", "--ignore-unmatch", "--"] + chunk)
        if r.returncode != 0:
            print("WARNING on chunk:", r.stderr.strip())
        removed.extend(chunk)

    print(f"Attempted to untrack {len(removed)} junk files from git (left as-is on disk).")

    # 2. Append .gitignore patterns (only if not already present).
    gi_path = os.path.join(BASE, ".gitignore")
    existing = ""
    if os.path.exists(gi_path):
        with open(gi_path, "r", encoding="utf-8") as f:
            existing = f.read()
    if "added by fix23_cleanup.py" not in existing:
        with open(gi_path, "a", encoding="utf-8") as f:
            f.write(GITIGNORE_ADDITIONS)
        print("OK: .gitignore updated with cleanup patterns.")
    else:
        print("SKIP: .gitignore already has cleanup patterns.")

    # 3. Stage the .gitignore change.
    run(["git", "add", ".gitignore"])

    # 4. Show status so the user (and you) can see exactly what's about to be committed.
    r = run(["git", "status", "--short"])
    print("\n--- git status --short (review before commit) ---")
    print(r.stdout)

    # 5. Commit.
    r = run(["git", "commit", "-m", "cleanup: untrack stray backup/junk files accidentally committed in fix22, add .gitignore guards"])
    print(r.stdout)
    print(r.stderr)

    print("\nDone. Ab 'git push' chalao taaki GitHub par bhi clean ho jaye.")

if __name__ == "__main__":
    main()
