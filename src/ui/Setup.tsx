import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { MIN_PLAYERS } from '../engine/game';
import { Button, Targets } from './parts';
import { Seats } from './Seats';
import { C } from './theme';
import type { GameControls } from './useGame';

export function Setup({ g }: { g: GameControls }) {
  const [name, setName] = useState('');
  const [dragging, setDragging] = useState(false);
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
      <ScrollView scrollEnabled={!dragging} keyboardShouldPersistTaps="handled" contentContainerStyle={s.scroll}>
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
        <Seats g={g} onDrag={setDragging} />
      </ScrollView>
      <View style={s.foot}>
        <Targets target={target} onChange={(t) => g.record([{ type: 'setTarget', target: t }])} />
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
  foot: { padding: 16, gap: 10, backgroundColor: C.panel },
  start: { minHeight: 56 },
  small: { color: C.soft, fontSize: 12, textAlign: 'center' },
});
