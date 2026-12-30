import { useEffect, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { statsOf, type Mode, type Result } from '../engine/history';
import { C } from './theme';

const RECENT = 50;
const when = (at: number) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export function Stats({ results, first, onBack }: { results: Result[]; first: Mode; onBack: () => void }) {
  const [mode, setMode] = useState(first);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onBack(); return true; });
    return () => sub.remove();
  }, [onBack]);
  const games = results.filter((r) => r.mode === mode);
  return (
    <ScrollView contentContainerStyle={s.scroll}>
      <View style={s.tabs}>
        {([['score', 'Scored games'], ['play', 'Against the computer']] as const).map(([m, label]) => (
          <Pressable key={m} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: m === mode }} aria-selected={m === mode} onPress={() => setMode(m)} style={[s.tab, m === mode && s.tabOn]}>
            <Text style={[s.tabText, m === mode && { color: C.ink }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {games.length === 0 ? <Text style={s.empty}>No finished games yet. Aborted games are not counted.</Text> : <Games games={games} />}
    </ScrollView>
  );
}

function Games({ games }: { games: Result[] }) {
  return (
    <>
      <View style={s.line}>
        <Text style={[s.name, s.head]}>Player</Text>
        {['Wins', 'Best bank', 'Best finish'].map((h) => <Text key={h} style={[s.cell, s.head]}>{h}</Text>)}
      </View>
      {statsOf(games).map((p) => (
        <View key={p.name} accessible accessibilityLabel={`${p.name}: won ${p.wins} of ${p.games}, highest bank ${p.highestBank}, highest finish ${p.highestFinish}`} style={[s.line, s.card]}>
          <Text numberOfLines={1} style={s.name}>{p.name}</Text>
          <Text style={s.cell}>{p.wins}<Text style={s.of}>/{p.games}</Text></Text>
          <Text style={s.cell}>{p.highestBank}</Text>
          <Text style={s.cell}>{p.highestFinish}</Text>
        </View>
      ))}
      <Text style={s.title}>Recent games</Text>
      {games.slice(-RECENT).reverse().map((r) => (
        <View key={r.at} style={[s.card, s.game]}>
          <Text style={s.winner}>{r.winner} won</Text>
          <Text style={s.soft}>{when(r.at)} · to {r.target} · {r.rounds} {r.rounds === 1 ? 'round' : 'rounds'}</Text>
          <Text style={s.soft}>{[...r.players].sort((a, b) => b.total - a.total).map((p) => `${p.name} ${p.total}`).join(' · ')}</Text>
        </View>
      ))}
    </>
  );
}

const s = StyleSheet.create({
  scroll: { padding: 12, gap: 6 },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  tab: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 2, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: C.gold, borderColor: C.gold },
  tabText: { color: C.cream, fontSize: 15, fontWeight: '700' },
  empty: { color: C.soft, fontSize: 16, padding: 16 },
  line: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 6 },
  card: { backgroundColor: C.row, borderRadius: 12, minHeight: 48 },
  name: { flex: 1.5, color: C.cream, fontSize: 17, fontWeight: '700' },
  cell: { flex: 1, color: C.cream, fontSize: 18, fontWeight: '800', textAlign: 'right', fontVariant: ['tabular-nums'] },
  head: { color: C.soft, fontSize: 13, fontWeight: '600' },
  of: { color: C.soft, fontSize: 13 },
  title: { color: C.cream, fontSize: 19, fontWeight: '800', marginTop: 14 },
  game: { padding: 12, gap: 2 },
  winner: { color: C.gold, fontSize: 17, fontWeight: '800' },
  soft: { color: C.soft, fontSize: 14 },
});
