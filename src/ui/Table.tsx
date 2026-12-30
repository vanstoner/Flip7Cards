import { useKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { activePlayers, dealerOf, holdsCards, MODIFIERS, NUMBERS, playerAfter, roundScore, secondChanceTakers, total, type Game, type Player } from '../engine/game';
import type { Special } from '../engine/play';
import { vocabulary } from '../engine/voice';
import { Button, Hand, modifierLabel, NumberKey } from './parts';
import { C } from './theme';
import type { GameControls } from './useGame';
import { useVoice } from './useVoice';

const BADGE = {
  active: null,
  stayed: { text: 'STAYED', color: C.green },
  frozen: { text: 'FROZEN', color: C.ice },
  bust: { text: 'BUST', color: C.red },
  flip7: { text: 'FLIP 7! +15', color: C.gold },
} as const;

export function Table({ g }: { g: GameControls }) {
  useKeepAwake();
  const { game } = g;
  const hints = useMemo(() => vocabulary(game), [game]);
  const voice = useVoice(hints, g.hear, g.setMessage);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const rowY = useRef(new Map<number, number>());
  const playing = game.phase === 'playing';
  // Off between rounds, and off until tapped again.
  const { stop } = voice;
  useEffect(() => { if (!playing) stop(); }, [playing, stop]);
  const { current } = g;
  const scrollTo = useCallback((id: number) => list.current?.scrollTo({ y: Math.max(0, (rowY.current.get(id) ?? 0) - 10), animated: true }), []);
  // With a big table, bring whoever is next into view.
  useEffect(() => { if (current !== null) scrollTo(current); }, [current, scrollTo]);
  const lead = Math.max(...game.players.map(total));

  return (
    <View style={s.root}>
      <ScrollView ref={list} style={s.list} contentContainerStyle={s.rows}>
        {game.players.map((p) => (
          <View key={p.id} onLayout={(e) => rowY.current.set(p.id, e.nativeEvent.layout.y)}>
            <Row p={p} dealer={p.id === game.dealer} current={p.id === g.current} leading={!playing && lead > 0 && total(p) === lead} onPress={() => g.choose(p.id)} disabled={!playing || p.status !== 'active' || game.flip3 !== null} />
          </View>
        ))}
      </ScrollView>
      <View style={s.pad}>
        {g.message !== null && <Text accessibilityLiveRegion="polite" numberOfLines={2} style={s.message}>{g.message}</Text>}
        {playing ? <Pad g={g} mic={voice} scrollTo={scrollTo} /> : <Over game={game} onNext={() => g.record([{ type: 'nextRound' }])} onRematch={() => g.record([{ type: 'rematch' }])} onChange={() => g.record([{ type: 'newGame' }])} />}
      </View>
    </View>
  );
}

export function Row({ p, dealer, current, leading, onPress, disabled }: { p: Player; dealer: boolean; current: boolean; leading: boolean; onPress: () => void; disabled: boolean }) {
  const badge = BADGE[p.status];
  const score = roundScore(p);
  const say = `${p.name}, ${badge ? badge.text.toLowerCase() : current ? 'to play' : 'in'}, round ${score}, total ${total(p)}${dealer ? ', dealer' : ''}`;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={say} accessibilityState={{ selected: current, disabled }} disabled={disabled} onPress={onPress}
      style={[s.row, current && s.rowCurrent, badge && s.rowOut, leading && s.rowLead]}>
      <View style={s.rowMain}>
        <View style={s.rowTop}>
          <Text numberOfLines={1} style={[s.name, p.status === 'bust' && s.struck]}>{p.name}</Text>
          {dealer && <Text style={[s.badge, s.dealer]}>DEALER</Text>}
          {badge && <Text style={[s.badge, { backgroundColor: badge.color }]}>{badge.text}</Text>}
        </View>
        <View style={p.status === 'bust' && s.faded}><Hand player={p} /></View>
      </View>
      <View style={s.scores}>
        <Text style={s.total}>{total(p)}</Text>
        <Text style={s.round}>{p.status === 'active' ? `+${score} at risk` : `+${score}`}</Text>
      </View>
    </Pressable>
  );
}

export const ASK: Record<Special, string> = { freeze: 'Freeze who?', flip3: 'Who flips three?', secondChance: 'Give Second Chance to?' };

function Pad({ g, mic, scrollTo }: { g: GameControls; mic: { on: boolean; toggle: () => void }; scrollTo: (id: number) => void }) {
  const { game, current } = g;
  const [asking, setAsking] = useState<Special | null>(null);
  const p = game.players.find((x) => x.id === current);
  if (!p) return null;

  const ask = (action: Special) => {
    if (action === 'secondChance' && !p.secondChance) { g.record([{ type: 'secondChance', player: p.id, to: p.id }]); return; }
    const able = action === 'secondChance' ? secondChanceTakers(game, p.id) : activePlayers(game);
    if (able.length === 0) g.record([{ type: 'secondChance', player: p.id, to: null }]);
    else if (able.length === 1) give(action, able[0]!.id);
    else setAsking(action);
  };
  const give = (action: Special, to: number) => {
    setAsking(null);
    g.record([{ type: action, player: p.id, to }]);
  };

  // A move or an undo by voice can empty the choice: then show the cards again.
  const choices = asking === 'secondChance' ? secondChanceTakers(game, p.id) : activePlayers(game);
  if (asking && choices.length > 0) {
    return (
      <View style={s.ask}>
        <Text style={s.who}>{ASK[asking]}</Text>
        <ScrollView style={s.askList} contentContainerStyle={s.askGrid}>
          {choices.map((c) => (
            <Button key={c.id} label={c.id === p.id ? `${c.name} (self)` : c.name} hint={`Give to ${c.name}`} onPress={() => give(asking, c.id)} color={asking === 'freeze' ? C.ice : C.gold} ink={C.ink} style={s.askButton} />
          ))}
        </ScrollView>
        <Button label="Cancel" onPress={() => setAsking(null)} />
      </View>
    );
  }

  return (
    <>
      <View style={s.whoRow}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Card for ${p.name}`} onPress={() => scrollTo(p.id)} style={s.whoPress}>
          <Text numberOfLines={1} style={s.who}>{p.name}{game.flip3 ? `: flip ${game.flip3.left} more` : ''}</Text>
        </Pressable>
        <Pressable accessibilityRole="switch" accessibilityLabel="Auto next player" accessibilityState={{ checked: g.autoNext }} aria-checked={g.autoNext}
          hitSlop={8} onPress={() => { g.setAutoNext(!g.autoNext); if (g.autoNext) g.choose(p.id); }} style={s.auto}>
          <Text style={s.autoText}>{g.autoNext ? '☑' : '☐'} Auto next</Text>
        </Pressable>
      </View>
      {[NUMBERS.slice(0, 7), NUMBERS.slice(7)].map((line, i) => (
        <View key={i} style={s.keys}>
          {line.map((n) => <NumberKey key={n} card={n} held={p.numbers.includes(n)} safe={p.secondChance} onPress={() => g.record([{ type: 'number', player: p.id, card: n }])} />)}
          {i === 1 && <View style={s.filler} />}
        </View>
      ))}
      <View style={s.keys}>
        {MODIFIERS.map((m) => (
          <Button key={m} small label={modifierLabel(m)} hint={m === 'x2' ? 'Times 2' : `Plus ${m.slice(1)}`} color={C.gold} ink={C.ink} disabled={p.modifiers.includes(m)} style={s.third}
            onPress={() => g.record([{ type: 'modifier', player: p.id, card: m }])} />
        ))}
      </View>
      <View style={s.keys}>
        <Button small label="❄ Freeze" hint="Freeze card" color={C.ice} ink={C.ink} style={s.third} onPress={() => ask('freeze')} />
        <Button small label="Flip 3" hint="Flip Three card" color="#F2E15C" ink={C.ink} style={s.third} onPress={() => ask('flip3')} />
        <Button small label="♥ 2nd chance" hint="Second Chance card" color="#C2456B" style={s.third} onPress={() => ask('secondChance')} />
      </View>
      <View style={s.keys}>
        <Button label={mic.on ? '● Listening' : '🎤 Voice'} hint={mic.on ? 'Stop listening' : 'Start listening'} color={mic.on ? C.red : C.row} style={s.third} onPress={mic.toggle} />
        <Button label={`Stay: bank ${roundScore(p)}`} hint="Stay" color={C.green} disabled={game.flip3 !== null || !holdsCards(p)} style={s.stay} onPress={() => g.record([{ type: 'stay', player: p.id }])} />
      </View>
    </>
  );
}

export function Over({ game, onNext, onRematch, onChange, change = 'Change players' }: { change?: string; game: Game; onNext: () => void; onRematch: () => void; onChange: () => void }) {
  const winner = game.players.find((p) => p.id === game.winner);
  const next = playerAfter(game, dealerOf(game)!.id);
  const tied = !winner && Math.max(...game.players.map(total)) >= game.target;
  return (
    <View style={s.ask}>
      <Text style={s.big}>{winner ? `${winner.name} wins!` : `Round ${game.round} done`}</Text>
      <Text style={s.sub}>{winner ? `${total(winner)} points in ${game.round} ${game.round === 1 ? 'round' : 'rounds'}` : tied ? 'A tie at the top: one more round decides it.' : `Playing to ${game.target}`}</Text>
      {!winner && <Text style={s.sub}>{next.name} deals next. First card to {playerAfter(game, next.id).name}.</Text>}
      {winner ? (
        <>
          <Button label="Rematch" color={C.green} onPress={onRematch} />
          <Button label={change} onPress={onChange} />
        </>
      ) : <Button label={`Start round ${game.round + 1}`} hint="Next round" color={C.green} onPress={onNext} />}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  list: { flex: 1 },
  rows: { padding: 10, gap: 6 },
  row: { flexDirection: 'row', borderRadius: 12, backgroundColor: C.row, paddingVertical: 7, paddingHorizontal: 12, borderWidth: 2, borderColor: 'transparent' },
  rowCurrent: { borderColor: C.gold },
  rowOut: { backgroundColor: C.rowOut },
  rowLead: { borderColor: C.green },
  rowMain: { flex: 1, minWidth: 0, gap: 4 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flexShrink: 1, color: C.cream, fontSize: 17, fontWeight: '700' },
  struck: { textDecorationLine: 'line-through', color: C.soft },
  faded: { opacity: 0.55 },
  badge: { color: C.ink, fontSize: 11, fontWeight: '800', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5, overflow: 'hidden' },
  dealer: { backgroundColor: C.soft },
  scores: { alignItems: 'flex-end', justifyContent: 'center', marginLeft: 8 },
  total: { color: C.cream, fontSize: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
  round: { color: C.soft, fontSize: 12 },
  pad: { backgroundColor: C.panel, padding: 10, gap: 6, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  message: { color: C.gold, fontSize: 14, fontWeight: '600' },
  whoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  whoPress: { flex: 1 },
  who: { color: C.cream, fontSize: 20, fontWeight: '800' },
  auto: { minHeight: 32, justifyContent: 'center' },
  autoText: { color: C.soft, fontSize: 14, fontWeight: '600' },
  keys: { flexDirection: 'row', gap: 5 },
  filler: { flex: 1 },
  third: { flex: 1, paddingHorizontal: 4 },
  stay: { flex: 2 },
  ask: { gap: 10, paddingVertical: 4 },
  askList: { maxHeight: 220 },
  askGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  askButton: { flexGrow: 1, minWidth: '45%' },
  big: { color: C.cream, fontSize: 28, fontWeight: '800', textAlign: 'center' },
  sub: { color: C.soft, fontSize: 16, textAlign: 'center' },
});
