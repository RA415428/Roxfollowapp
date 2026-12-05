import { registerPlugin } from '@capacitor/core';
import { setClientAppVersion } from './versionCheck';

export interface AppVersionNativePlugin {
  getVersion(): Promise<{ version: string }>;
}

const AppVersionNative = registerPlugin<AppVersionNativePlugin>('AppVersionNative');

// Reads the REAL installed APK version (from Android's PackageManager, which in
// turn comes from android/app/build.gradle's versionName at build time) and
// stores it locally so getClientAppVersion() reports the true installed build
// instead of a hardcoded fallback string that never changes between releases.
export async function syncRealAppVersionFromNative(): Promise<void> {
  try {
    const cap = (window as any).Capacitor;
    if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) {
      return; // Running in a plain browser/web context — nothing to sync.
    }
    const result = await AppVersionNative.getVersion();
    if (result && typeof result.version === 'string' && result.version.trim()) {
      setClientAppVersion(result.version.trim());
    }
  } catch {
    // Older installed APKs (built before this native plugin existed) simply
    // don't have it registered yet — safe to ignore and keep the old fallback.
  }
}
