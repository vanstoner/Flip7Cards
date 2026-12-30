import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './src/ui/parts';
import { Setup } from './src/ui/Setup';
import { Table } from './src/ui/Table';
import { C } from './src/ui/theme';
import { useGame } from './src/ui/useGame';

export default function App() {
  return (
    <SafeAreaProvider style={s.back}>
      <StatusBar style="light" />
      <Screens />
    </SafeAreaProvider>
  );
}

function Screens() {
  const g = useGame();
  const setup = g.game.phase === 'setup';
  return (
    <SafeAreaView style={s.root}>
      <View style={s.head}>
        <Text numberOfLines={1} style={s.title}>{setup ? 'Flip7Cards' : `Round ${g.game.round} · to ${g.game.target}`}</Text>
        {!setup && <Button small label="New" hint="New game" onPress={() => g.record([{ type: 'newGame' }])} />}
        <Button small label="↶ Undo" hint="Undo" disabled={!g.canUndo} color={C.cream} ink={C.ink} onPress={g.undo} />
      </View>
      {setup && g.message !== null && <Text accessibilityLiveRegion="polite" style={s.message}>{g.message}</Text>}
      {g.loaded && (setup ? <Setup g={g} /> : <Table g={g} />)}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  back: { flex: 1, backgroundColor: C.table },
  root: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 6 },
  title: { flex: 1, color: C.cream, fontSize: 21, fontWeight: '800' },
  message: { color: C.gold, fontSize: 15, fontWeight: '600', paddingHorizontal: 16 },
});
