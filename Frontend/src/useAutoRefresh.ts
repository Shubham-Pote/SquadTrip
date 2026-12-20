import { useEffect, useEffectEvent, useState } from "react";

export function useAutoRefresh(enabled: boolean, refresh: (current: () => boolean) => Promise<void>) {
  const [warning, setWarning] = useState("");
  const update = useEffectEvent(refresh);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let running = false;
    async function tick() {
      if (document.hidden || running) return;
      running = true;
      try {
        await update(() => active);
        if (active) setWarning("");
      } catch (error) {
        if (active) setWarning(error instanceof Error && "status" in error && error.status === 404
          ? "This trip is no longer available to you." : "Updates paused. Retrying automatically…");
      } finally { running = false; }
    }
    const timer = window.setInterval(tick, 8000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [enabled]);
  return warning;
}
