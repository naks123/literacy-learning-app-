import { useProfiles } from "../../store/profiles";
import { useSettings } from "../../store/settings";

type CalmSettings = { calmMode: boolean; calmForYoung?: boolean };

/** Same rule as WS4's `calmFor` in src/store/settings.ts: on when asked for, or by default for readers aged 4 or 5. */
export function calmFor(settings: CalmSettings, ageBand: 4 | 5 | 6 | 7 | null | undefined): boolean {
  if (settings.calmMode) return true;
  return settings.calmForYoung !== false && (ageBand === 4 || ageBand === 5);
}

/**
 * Calm mode for the active reader: big motion becomes a fade, small motion becomes an edge color.
 * TODO(WS4 merge): this is a shim. Delete the body and re-export `useCalm` from src/store/settings.ts
 * (WS4 owns it). Kid UI must call this hook, never read `calmMode` directly.
 */
export function useCalm(): boolean {
  const calmMode = useSettings((st) => st.calmMode);
  const calmForYoung = useSettings((st) => (st as CalmSettings).calmForYoung);
  const ageBand = useProfiles((st) => st.profiles.find((p) => p.id === st.activeId)?.ageBand ?? null);
  return calmFor({ calmMode, calmForYoung }, ageBand);
}
