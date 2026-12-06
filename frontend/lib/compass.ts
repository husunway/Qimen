/**
 * 手机指南针：iPhone 用 deviceorientation 的 webkitCompassHeading（需用户点按授权），
 * Android 用 deviceorientationabsolute。全页共用一份读数。
 */
import { useSyncExternalStore } from "react";

export type CompassState =
  | { status: "off" }
  | { status: "waiting" } // 已开启，等第一笔读数
  | { status: "on"; heading: number } // 手机顶端所指的方位角，0 为北，顺时针
  | { status: "denied" }
  | { status: "unsupported" };

type IOSOrientationEvent = DeviceOrientationEvent & { webkitCompassHeading?: number };
type IOSOrientationConstructor = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<"granted" | "denied"> };

let state: CompassState = { status: "off" };
const listeners = new Set<() => void>();
const set = (next: CompassState) => {
  state = next;
  listeners.forEach((l) => l());
};

function screenAngle(): number {
  return screen.orientation?.angle ?? 0;
}

function onIOS(e: IOSOrientationEvent) {
  if (typeof e.webkitCompassHeading === "number") set({ status: "on", heading: (e.webkitCompassHeading + screenAngle()) % 360 });
}

function onAbsolute(e: DeviceOrientationEvent) {
  if (e.alpha === null) return;
  set({ status: "on", heading: (360 - e.alpha + screenAngle()) % 360 });
}

let timer: ReturnType<typeof setTimeout> | undefined;

/** 必须在点按事件里调用（iOS 授权要求） */
export async function startCompass(): Promise<void> {
  if (state.status === "on" || state.status === "waiting") return;
  if (typeof DeviceOrientationEvent === "undefined") return set({ status: "unsupported" });
  const Ctor = DeviceOrientationEvent as IOSOrientationConstructor;
  if (typeof Ctor.requestPermission === "function") {
    try {
      if ((await Ctor.requestPermission()) !== "granted") return set({ status: "denied" });
    } catch {
      return set({ status: "denied" });
    }
  }
  set({ status: "waiting" });
  const absolute = "ondeviceorientationabsolute" in window; // Android Chrome：相对地磁北
  if (absolute) {
    window.addEventListener("deviceorientationabsolute", onAbsolute as EventListener);
  } else {
    window.addEventListener("deviceorientation", onIOS as EventListener);
  }
  // 电脑等没有磁力计的设备收不到读数
  clearTimeout(timer);
  timer = setTimeout(() => state.status === "waiting" && stopCompass("unsupported"), 3000);
}

export function stopCompass(next: "off" | "unsupported" = "off"): void {
  window.removeEventListener("deviceorientationabsolute", onAbsolute as EventListener);
  window.removeEventListener("deviceorientation", onIOS as EventListener);
  clearTimeout(timer);
  set({ status: next });
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
const OFF: CompassState = { status: "off" };

export const useCompass = () => useSyncExternalStore(subscribe, () => state, () => OFF);

/** 八宫的方位角：坎北 0°，顺时针 */
export const PALACE_BEARING: Record<number, number> = { 1: 0, 8: 45, 3: 90, 4: 135, 9: 180, 2: 225, 7: 270, 6: 315 };
