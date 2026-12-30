import { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { dealerOf, playerAfter, type Player } from '../engine/game';
import { C } from './theme';
import type { GameControls } from './useGame';

const GAP = 8;

/** The players in seating order. Drag the handle to move one; tap Deal to choose who deals first. */
export function Seats({ g, onDrag }: { g: GameControls; onDrag: (dragging: boolean) => void }) {
  const { players } = g.game;
  const [drag, setDrag] = useState<{ id: number; dy: number } | null>(null);
  const [height, setHeight] = useState(52);
  const pitch = height + GAP;
  const dealer = dealerOf(g.game);
  const place = (from: number, dy: number) => Math.min(players.length - 1, Math.max(0, from + Math.round(dy / pitch)));
  const move = (id: number, to: number) => {
    const from = players.findIndex((p) => p.id === id);
    if (to !== from && to >= 0 && to < players.length) g.record([{ type: 'movePlayer', player: id, to }]);
  };
  const from = drag ? players.findIndex((p) => p.id === drag.id) : -1;
  const to = drag ? place(from, drag.dy) : -1;
  /** The others make room while one is dragged. */
  const shift = (i: number) => (!drag || i === from ? 0 : i > from && i <= to ? -pitch : i < from && i >= to ? pitch : 0);

  return (
    <View style={s.list}>
      {players.map((p, i) => (
        <View key={p.id} testID={`seat-${i + 1}`} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
          style={[s.player, { transform: [{ translateY: drag?.id === p.id ? drag.dy : shift(i) }] }, drag?.id === p.id && s.dragged]}>
          <Handle p={p} place={i + 1} onMove={(by) => move(p.id, i + by)}
            onDrag={(dy) => { if (dy === 0) onDrag(true); setDrag({ id: p.id, dy }); }}
            onDrop={(dy) => { onDrag(false); setDrag(null); if (dy !== null) move(p.id, place(i, dy)); }} />
          <Text numberOfLines={1} style={s.name}>{p.name}</Text>
          <Pressable accessibilityRole="radio" accessibilityLabel={`${p.name} deals first`} accessibilityState={{ checked: p.id === dealer?.id }} aria-checked={p.id === dealer?.id}
            hitSlop={6} onPress={() => { if (p.id !== g.game.dealer) g.record([{ type: 'setDealer', player: p.id }]); }} style={[s.deal, p.id === dealer?.id && s.dealOn]}>
            <Text style={[s.dealText, p.id === dealer?.id && { color: C.ink }]}>{p.id === dealer?.id ? 'Dealer' : 'Deal'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${p.name}`} hitSlop={4} style={s.remove}
            onPress={() => g.record([{ type: 'removePlayer', player: p.id }])}>
            <Text style={s.removeText}>✕</Text>
          </Pressable>
        </View>
      ))}
      {dealer && players.length > 1 && (
        <Text style={s.note}>Drag ≡ to match your seats. {dealer.name} deals first, so {playerAfter(g.game, dealer.id).name} gets the first card.</Text>
      )}
    </View>
  );
}

function Handle({ p, place, onMove, onDrag, onDrop }: {
  p: Player; place: number; onMove: (by: number) => void; onDrag: (dy: number) => void; onDrop: (dy: number | null) => void;
}) {
  // The responder lives as long as the row; it always calls the newest handlers.
  const latest = useRef({ onDrag, onDrop });
  latest.current = { onDrag, onDrop };
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false, // the list must not scroll away with it
    onPanResponderGrant: () => latest.current.onDrag(0),
    onPanResponderMove: (_, t) => latest.current.onDrag(t.dy),
    onPanResponderRelease: (_, t) => latest.current.onDrop(t.dy),
    onPanResponderTerminate: () => latest.current.onDrop(null),
  }), []);
  return (
    <View {...pan.panHandlers} accessible accessibilityRole="adjustable" accessibilityLabel={`Move ${p.name}`} accessibilityValue={{ text: `Seat ${place}` }}
      accessibilityActions={[{ name: 'increment', label: 'Move up' }, { name: 'decrement', label: 'Move down' }]}
      onAccessibilityAction={(e) => onMove(e.nativeEvent.actionName === 'increment' ? -1 : 1)} style={s.handle}>
      <Text style={s.handleText}>≡</Text>
    </View>
  );
}

const s = StyleSheet.create({
  list: { gap: GAP },
  player: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.row, borderRadius: 12, minHeight: 52 },
  dragged: { zIndex: 1, elevation: 6, backgroundColor: C.line },
  handle: { width: 48, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  handleText: { color: C.soft, fontSize: 24, fontWeight: '700' },
  name: { flex: 1, color: C.cream, fontSize: 18, fontWeight: '700' },
  deal: { minHeight: 36, minWidth: 64, paddingHorizontal: 10, borderRadius: 18, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  dealOn: { backgroundColor: C.gold, borderColor: C.gold },
  dealText: { color: C.soft, fontSize: 14, fontWeight: '700' },
  remove: { width: 46, height: 48, alignItems: 'center', justifyContent: 'center' },
  removeText: { color: C.soft, fontSize: 18 },
  note: { color: C.soft, fontSize: 14 },
});
