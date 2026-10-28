import { router } from "expo-router";
import { Pressable, ScrollView, Text } from "react-native";
import { LESSONS } from "../src/lib/curriculum/data";
import { useProfiles } from "../src/store/profiles";
import { ink, role, surface } from "../src/theme/tokens";

// Dev route: every lesson with a play link (Section 16.2).
export default function Dev() {
  const active = useProfiles((s) => s.activeId ?? s.profiles[0]?.id ?? null);
  return (
    <ScrollView style={{ backgroundColor: surface.paper }} contentContainerStyle={{ padding: 24, gap: 6 }}>
      <Text style={{ fontSize: 24, fontWeight: "700", color: ink.base }}>All lessons {active ? "" : "(add a reader first)"}</Text>
      {LESSONS.map((l) => (
        <Pressable key={l.lessonNumber} disabled={!active} onPress={() => { useProfiles.getState().setActive(active); router.push(`/lesson/${l.lessonNumber}`); }}>
          <Text style={{ fontSize: 16, color: role.action.stroke }}>{l.lessonNumber}. {l.concept} · {l.activityType} · {l.avatarTitle}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
