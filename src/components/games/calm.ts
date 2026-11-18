// Calm mode for games and the Tracer. WS4 owns useCalm() in src/store/settings.ts; until that
// merges, this shim mirrors its rule (device setting, or a reader aged 4 or 5 unless a grown-up
// turned that default off). Once WS4 is in, its useCalm is used directly.

import * as SettingsModule from "../../store/settings";
import { useSettings } from "../../store/settings";
import { useProfiles } from "../../store/profiles";

type Ws4Api = { useCalm?: () => boolean };

function useCalmCompat(): boolean {
  const calmMode = useSettings((st) => st.calmMode);
  const forYoung = useSettings((st) => (st as { calmForYoung?: boolean }).calmForYoung);
  const age = useProfiles((s) => s.profiles.find((p) => p.id === s.activeId)?.ageBand ?? null);
  return calmMode || (forYoung !== false && (age === 4 || age === 5));
}

export const useCalm: () => boolean = (SettingsModule as unknown as Ws4Api).useCalm ?? useCalmCompat;
