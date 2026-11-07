/**
 * Hardware Screen Wake Lock Utility for Kiosk & TV Displays
 * Path: src/lib/hardware/screen-wake-lock.ts
 */

export interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: string, listener: EventListener) => void;
}

export class ScreenWakeLockManager {
  private sentinel: WakeLockSentinelLike | null = null;
  private isEnabled = false;

  private onVisibilityChange = async () => {
    if (this.isEnabled && document.visibilityState === 'visible') {
      await this.acquire();
    }
  };

  /**
   * Checks if the Screen Wake Lock API is supported by the current browser/OS.
   */
  public isSupported(): boolean {
    return typeof window !== 'undefined' && 'wakeLock' in navigator;
  }

  /**
   * Requests a screen wake lock to prevent the display from sleeping.
   */
  public async acquire(): Promise<boolean> {
    if (!this.isSupported()) {
      return false;
    }

    try {
      this.sentinel = await (navigator as unknown as { wakeLock: { request: (type: string) => Promise<WakeLockSentinelLike> } }).wakeLock.request('screen');
      this.isEnabled = true;

      document.removeEventListener('visibilitychange', this.onVisibilityChange);
      document.addEventListener('visibilitychange', this.onVisibilityChange);

      return true;
    } catch {
      return false;
    }
  }

  /**
   * Releases the active wake lock.
   */
  public async release(): Promise<void> {
    this.isEnabled = false;
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    if (this.sentinel && !this.sentinel.released) {
      try {
        await this.sentinel.release();
      } catch {
        // Silently ignore release failure on unmount
      } finally {
        this.sentinel = null;
      }
    }
  }
}

export const screenWakeLock = new ScreenWakeLockManager();
