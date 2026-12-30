import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import type { Mode } from './src/engine/history';
import { Home } from './src/ui/Home';
import { Button } from './src/ui/parts';
import { PlaySetup, PlayTable } from './src/ui/Play';
import { Setup } from './src/ui/Setup';
import { Stats } from './src/ui/Stats';
import { Table } from './src/ui/Table';
import { C } from './src/ui/theme';
import { useGame } from './src/ui/useGame';
import { useHistory } from './src/ui/useHistory';
import { usePlay } from './src/ui/usePlay';

const MODE_KEY = 'flip7cards.mode.v1';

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
  const c = usePlay(history);
  const [mode, setMode] = useState<Mode | null>(null);
  const [modeLoaded, setModeLoaded] = useState(false);
  const [stats, setStats] = useState(false);
  const [aborting, setAborting] = useState(false);
  const closeStats = useCallback(() => setStats(false), []);
  useEffect(() => {
    AsyncStorage.getItem(MODE_KEY).catch(() => null).then((m) => {
      if (m === 'score' || m === 'play') setMode(m);
      setModeLoaded(true);
    });
  }, []);
  const go = (m: Mode | null) => {
    setMode(m);
    setAborting(false);
    if (m) AsyncStorage.setItem(MODE_KEY, m).catch(() => {});
  };

  const game = mode === 'score' ? g.game : mode === 'play' ? c.game : null;
  const phase = game?.phase ?? 'setup';
  const setup = phase === 'setup';
  const canAbort = phase === 'playing' || phase === 'roundOver';
  const abort = () => {
    setAborting(false);
    if (mode === 'play') c.leave();
    else if (g.record([{ type: 'newGame' }])) g.setMessage('Game aborted and not counted. Undo brings it back.');
  };

  if (!(modeLoaded && g.loaded && c.loaded && history.loaded)) return null;
  if (stats) {
    return (
      <SafeAreaView style={s.root}>
        <View style={s.head}>
          <Text style={s.title}>Stats</Text>
          <Button small label="Done" onPress={closeStats} />
        </View>
        <Stats results={history.results} first={mode ?? 'score'} onBack={closeStats} />
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={s.root}>
      <View style={s.head}>
        {mode && <Button small label="‹" hint="Home" style={s.home} onPress={() => go(null)} />}
        {setup || !game ? <Text numberOfLines={1} style={s.title}>Flip7Cards</Text> : (
          <View style={s.titles}>
            <Text numberOfLines={1} style={s.round}>Round {game.round}</Text>
            <Text numberOfLines={1} style={s.target}>First to {game.target}</Text>
          </View>
        )}
        {setup && <Button small label="Stats" onPress={() => setStats(true)} />}
        {phase === 'gameOver' && mode === 'score' && <Button small label="New" hint="New game" onPress={() => g.record([{ type: 'newGame' }])} />}
        {canAbort && <Button small label="Abort" hint="Abort game" onPress={() => setAborting(true)} />}
        {mode === 'score' && <Button small label="↶ Undo" hint="Undo" disabled={!g.canUndo} color={C.cream} ink={C.ink} onPress={() => { setAborting(false); g.undo(); }} />}
      </View>
      {aborting && canAbort && <ConfirmAbort onYes={abort} onNo={() => setAborting(false)} />}
      {mode === null && <Home running={{ score: g.game.phase !== 'setup' && g.game.phase !== 'gameOver', play: c.game !== null && c.game.phase !== 'gameOver' }} onChoose={go} />}
      {mode === 'score' && setup && g.message !== null && <Text accessibilityLiveRegion="polite" style={s.message}>{g.message}</Text>}
      {mode === 'score' && (setup ? <Setup g={g} /> : <Table g={g} />)}
      {mode === 'play' && (c.play && c.game ? <PlayTable c={c} play={c.play} game={c.game} /> : <PlaySetup c={c} />)}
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
  home: { minWidth: 46 },
  titles: { flex: 1, minWidth: 0 },
  round: { color: C.cream, fontSize: 18, fontWeight: '800' },
  target: { color: C.soft, fontSize: 13, fontWeight: '600' },
  confirm: { backgroundColor: C.panel, padding: 12, gap: 8, marginHorizontal: 10, borderRadius: 12 },
  confirmText: { color: C.cream, fontSize: 16, fontWeight: '700' },
  confirmRow: { flexDirection: 'row', gap: 8 },
  half: { flex: 1 },
  message: { color: C.gold, fontSize: 15, fontWeight: '600', paddingHorizontal: 16 },
});
