import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { MIN_PLAYERS, TARGETS } from '../engine/game';
import { Button } from './parts';
import { C } from './theme';
import type { GameControls } from './useGame';

export function Setup({ g }: { g: GameControls }) {
  const [name, setName] = useState('');
  const { players, target } = g.game;
  const taken = new Set(players.map((p) => p.name.toLowerCase()));

  const add = () => {
    let next = name.trim();
    if (!next) {
      let n = players.length + 1;
      while (taken.has(`player ${n}`)) n++;
      next = `Player ${n}`;
    }
    if (g.record([{ type: 'addPlayer', name: next }])) setName('');
  };
  const known = g.knownNames.filter((n) => !taken.has(n.toLowerCase()) && !/^player \d+$/i.test(n)).slice(0, 12);
  const short = MIN_PLAYERS - players.length;

  return (
    <View style={s.root}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.scroll}>
        <Text style={s.heading}>Who’s playing?</Text>
        <View style={s.addRow}>
          <TextInput value={name} onChangeText={setName} onSubmitEditing={add} submitBehavior="submit" blurOnSubmit={false} returnKeyType="next"
            placeholder="Name" placeholderTextColor="#6B7E86" accessibilityLabel="Player name" autoCapitalize="words" autoCorrect={false} maxLength={16} style={s.input} />
          <Button label="Add" hint="Add player" onPress={add} color={C.gold} ink={C.ink} style={s.add} />
        </View>
        {known.length > 0 && (
          <View style={s.chips}>
            {known.map((n) => <Button key={n} small label={`+ ${n}`} hint={`Add ${n}`} onPress={() => g.record([{ type: 'addPlayer', name: n }])} />)}
          </View>
        )}
        {players.map((p, i) => (
          <View key={p.id} style={s.player}>
            <Text style={s.order}>{i + 1}</Text>
            <Text numberOfLines={1} style={s.name}>{p.name}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${p.name}`} hitSlop={6} style={s.remove}
              onPress={() => g.record([{ type: 'removePlayer', player: p.id }])}>
              <Text style={s.removeText}>✕</Text>
            </Pressable>
          </View>
        ))}
        {players.length > 1 && <Text style={s.note}>In dealing order. {players[0]!.name} gets the first card.</Text>}
      </ScrollView>
      <View style={s.foot}>
        <Text style={s.label}>First to</Text>
        <View style={s.targets}>
          {TARGETS.map((t) => (
            <Pressable key={t} accessibilityRole="radio" accessibilityLabel={`${t} points`} accessibilityState={{ checked: t === target }} aria-checked={t === target}
              onPress={() => { if (t !== target) g.record([{ type: 'setTarget', target: t }]); }} style={[s.target, t === target && s.targetOn]}>
              <Text style={[s.targetText, t === target && { color: C.ink }]}>{t}</Text>
            </Pressable>
          ))}
        </View>
        <Button label={short > 0 ? `Add ${short} more to start` : 'Start game'} disabled={short > 0} color={C.green} onPress={() => g.record([{ type: 'start' }])} style={s.start} />
        <Text style={s.small}>Unofficial. Not affiliated with the makers of Flip 7.</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16, gap: 10 },
  heading: { color: C.cream, fontSize: 24, fontWeight: '800' },
  addRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, minWidth: 0, minHeight: 50, borderRadius: 12, backgroundColor: C.cream, color: C.ink, paddingHorizontal: 14, fontSize: 18 },
  add: { minWidth: 80 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  player: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.row, borderRadius: 12, paddingLeft: 14, minHeight: 50 },
  order: { color: C.soft, width: 24, fontSize: 15, fontWeight: '700' },
  name: { flex: 1, color: C.cream, fontSize: 18, fontWeight: '700' },
  remove: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  removeText: { color: C.soft, fontSize: 18 },
  note: { color: C.soft, fontSize: 14 },
  foot: { padding: 16, gap: 10, backgroundColor: C.panel },
  label: { color: C.soft, fontSize: 15, fontWeight: '600' },
  targets: { flexDirection: 'row', gap: 8 },
  target: { flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 2, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  targetOn: { backgroundColor: C.gold, borderColor: C.gold },
  targetText: { color: C.cream, fontSize: 19, fontWeight: '800' },
  start: { minHeight: 56 },
  small: { color: C.soft, fontSize: 12, textAlign: 'center' },
});
