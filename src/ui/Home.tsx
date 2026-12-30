import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Mode } from '../engine/history';
import { C } from './theme';

export function Home({ running, onChoose }: { running: Record<Mode, boolean>; onChoose: (m: Mode) => void }) {
  const choice = (mode: Mode, title: string, about: string, color: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={() => onChoose(mode)} style={({ pressed }) => [s.card, { backgroundColor: color }, pressed && s.pressed]}>
      <Text style={s.title}>{title}</Text>
      <Text style={s.about}>{running[mode] ? 'Game in progress: carry on' : about}</Text>
    </Pressable>
  );
  return (
    <View style={s.root}>
      {choice('score', 'Score a game', 'You have the cards. Tap or say what was dealt.', C.gold)}
      {choice('play', 'Play the computer', 'No cards needed. You against three characters.', C.ice)}
      <Text style={s.small}>Unofficial. Not affiliated with the makers of Flip 7.</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, padding: 16, gap: 14, justifyContent: 'center' },
  card: { borderRadius: 18, padding: 24, gap: 6, minHeight: 130, justifyContent: 'center' },
  pressed: { opacity: 0.8 },
  title: { color: C.ink, fontSize: 26, fontWeight: '900' },
  about: { color: C.ink, fontSize: 16 },
  small: { color: C.soft, fontSize: 12, textAlign: 'center', marginTop: 10 },
});
