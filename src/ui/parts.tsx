import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Modifier, NumberCard, Player } from '../engine/game';
import { C, NUMBER_INK } from './theme';

const NAMES = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
export const modifierLabel = (m: Modifier) => (m === 'x2' ? '×2' : m);
/** Text on fixed-size cards may grow only this much with the phone's font setting. */
const FIT = 1.15;

export function Button({ label, onPress, color = C.row, ink = C.cream, disabled = false, style, hint, small = false }: {
  label: string; onPress: () => void; color?: string; ink?: string; disabled?: boolean; style?: StyleProp<ViewStyle>; hint?: string; small?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={hint ?? label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.button, small && s.small, { backgroundColor: color }, disabled && s.disabled, pressed && s.pressed, style]}>
      <Text maxFontSizeMultiplier={FIT} numberOfLines={1} adjustsFontSizeToFit style={[s.buttonText, small && s.smallText, { color: ink }]}>{label}</Text>
    </Pressable>
  );
}

export function NumberKey({ card, held, safe, onPress }: { card: NumberCard; held: boolean; safe: boolean; onPress: () => void }) {
  const ink = NUMBER_INK[card]!;
  const note = held ? (safe ? 'SAVED' : 'BUST') : NAMES[card]!.toUpperCase();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Card ${card}`} accessibilityHint={held ? (safe ? 'Uses Second Chance' : 'Busts this player') : undefined}
      onPress={onPress} style={({ pressed }) => [s.key, held && { backgroundColor: safe ? '#FFD9E2' : '#F3C4B5' }, pressed && s.keyPressed]}>
      <View style={[s.keyFrame, { borderColor: ink }]}>
        <Text maxFontSizeMultiplier={FIT} style={[s.keyNumber, { color: ink }]}>{card}</Text>
        <Text allowFontScaling={false} numberOfLines={1} style={[s.keyName, { color: held ? C.ink : ink }]}>{note}</Text>
      </View>
    </Pressable>
  );
}

export function Hand({ player }: { player: Player }) {
  return (
    <View style={s.hand}>
      {player.numbers.map((n) => <Mini key={n} ink={NUMBER_INK[n]!}>{n}</Mini>)}
      {player.bustOn !== null && <Mini ink={C.cream} back={C.red}>{player.bustOn}</Mini>}
      {player.modifiers.map((m) => <Mini key={m} ink={C.ink} back={C.gold}>{modifierLabel(m)}</Mini>)}
      {player.secondChance && <Mini ink={C.cream} back="#C2456B">♥</Mini>}
    </View>
  );
}

function Mini({ children, ink, back = C.cream }: { children: ReactNode; ink: string; back?: string }) {
  return <View style={[s.mini, { backgroundColor: back }]}><Text maxFontSizeMultiplier={FIT} style={[s.miniText, { color: ink }]}>{children}</Text></View>;
}

const s = StyleSheet.create({
  button: { minHeight: 48, borderRadius: 12, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  small: { minHeight: 44 },
  buttonText: { fontSize: 17, fontWeight: '700' },
  smallText: { fontSize: 15 },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.75, transform: [{ scale: 0.97 }] },
  key: { flex: 1, aspectRatio: 0.72, maxHeight: 92, backgroundColor: C.cream, borderRadius: 8, padding: 3 },
  keyPressed: { transform: [{ translateY: -6 }, { scale: 1.06 }] },
  keyFrame: { flex: 1, borderWidth: 1.5, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  keyNumber: { fontSize: 25, fontWeight: '900' },
  keyName: { fontSize: 7.5, fontWeight: '800', letterSpacing: 0.3 },
  hand: { flexDirection: 'row', flexWrap: 'wrap', gap: 3, minHeight: 24 },
  mini: { minWidth: 21, height: 24, borderRadius: 4, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  miniText: { fontSize: 13, fontWeight: '800' },
});
