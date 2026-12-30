import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './src/ui/parts';
import { Setup } from './src/ui/Setup';
import { Stats } from './src/ui/Stats';
import { Table } from './src/ui/Table';
import { C } from './src/ui/theme';
import { useGame } from './src/ui/useGame';
import { useHistory } from './src/ui/useHistory';

export default function App() {
  return (
    <SafeAreaProvider style={s.back}>
      <StatusBar style="light" />
      <Screens />
    </SafeAreaProvider>
  );
}

function Screens() {
  const history = useHistory();
  const g = useGame(history);
  const [stats, setStats] = useState(false);
  const [aborting, setAborting] = useState(false);
  const closeStats = useCallback(() => setStats(false), []);
  const { phase } = g.game;
  const setup = phase === 'setup';
  const abort = () => {
    setAborting(false);
    if (g.record([{ type: 'newGame' }])) g.setMessage('Game aborted and not counted. Undo brings it back.');
  };
  if (stats) {
    return (
      <SafeAreaView style={s.root}>
        <View style={s.head}>
          <Text style={s.title}>Stats</Text>
          <Button small label="Done" onPress={closeStats} />
        </View>
        <Stats results={history.results} mode="score" onBack={closeStats} />
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={s.root}>
      <View style={s.head}>
        <Text numberOfLines={1} style={s.title}>{setup ? 'Flip7Cards' : `Round ${g.game.round} · to ${g.game.target}`}</Text>
        {setup && <Button small label="Stats" onPress={() => setStats(true)} />}
        {phase === 'gameOver' && <Button small label="New" hint="New game" onPress={() => g.record([{ type: 'newGame' }])} />}
        {!setup && phase !== 'gameOver' && <Button small label="Abort" hint="Abort game" onPress={() => setAborting(true)} />}
        <Button small label="↶ Undo" hint="Undo" disabled={!g.canUndo} color={C.cream} ink={C.ink} onPress={() => { setAborting(false); g.undo(); }} />
      </View>
      {aborting && !setup && phase !== 'gameOver' && <ConfirmAbort onYes={abort} onNo={() => setAborting(false)} />}
      {setup && g.message !== null && <Text accessibilityLiveRegion="polite" style={s.message}>{g.message}</Text>}
      {g.loaded && history.loaded && (setup ? <Setup g={g} /> : <Table g={g} />)}
    </SafeAreaView>
  );
}

function ConfirmAbort({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  return (
    <View accessibilityLiveRegion="polite" style={s.confirm}>
      <Text style={s.confirmText}>Abort this game? It will not count.</Text>
      <View style={s.confirmRow}>
        <Button small label="Keep playing" style={s.half} onPress={onNo} />
        <Button small label="Abort" hint="Yes, abort" color={C.red} style={s.half} onPress={onYes} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  back: { flex: 1, backgroundColor: C.table },
  root: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 6 },
  title: { flex: 1, color: C.cream, fontSize: 21, fontWeight: '800' },
  confirm: { backgroundColor: C.panel, padding: 12, gap: 8, marginHorizontal: 10, borderRadius: 12 },
  confirmText: { color: C.cream, fontSize: 16, fontWeight: '700' },
  confirmRow: { flexDirection: 'row', gap: 8 },
  half: { flex: 1 },
  message: { color: C.gold, fontSize: 15, fontWeight: '600', paddingHorizontal: 16 },
});
