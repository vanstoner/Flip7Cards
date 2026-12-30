import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { TARGETS, type Modifier, type NumberCard, type Player, type Target } from '../engine/game';
import type { Card } from '../engine/play';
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

const SPECIAL = {
  freeze: { mark: '❄', name: 'FREEZE', back: C.ice },
  flip3: { mark: '3', name: 'FLIP THREE', back: '#F2E15C' },
  secondChance: { mark: '♥', name: '2ND CHANCE', back: '#F2A0B7' },
} as const;

/** One card, large. No card shows its back. */
export function Face({ card }: { card: Card | null }) {
  if (card === null) return <View style={[s.face, { backgroundColor: C.row }]}><View style={[s.keyFrame, { borderColor: C.soft }]}><Text allowFontScaling={false} style={[s.faceMark, { color: C.soft }]}>7</Text></View></View>;
  const look = typeof card === 'number' ? { mark: String(card), name: NAMES[card]!.toUpperCase(), back: C.cream, ink: NUMBER_INK[card]! }
    : card in SPECIAL ? { ...SPECIAL[card as keyof typeof SPECIAL], ink: C.ink } : { mark: modifierLabel(card as Modifier), name: 'BONUS', back: C.gold, ink: C.ink };
  return (
    <View style={[s.face, { backgroundColor: look.back }]}>
      <View style={[s.keyFrame, { borderColor: look.ink }]}>
        <Text allowFontScaling={false} style={[s.faceMark, { color: look.ink }]}>{look.mark}</Text>
        <Text allowFontScaling={false} numberOfLines={1} style={[s.keyName, { color: look.ink }]}>{look.name}</Text>
      </View>
    </View>
  );
}

export function Targets({ target, onChange }: { target: Target; onChange: (t: Target) => void }) {
  return (
    <>
      <Text style={s.label}>First to</Text>
      <View style={s.targets}>
        {TARGETS.map((t) => (
          <Pressable key={t} accessibilityRole="radio" accessibilityLabel={`${t} points`} accessibilityState={{ checked: t === target }} aria-checked={t === target}
            onPress={() => { if (t !== target) onChange(t); }} style={[s.target, t === target && s.targetOn]}>
            <Text style={[s.targetText, t === target && { color: C.ink }]}>{t}</Text>
          </Pressable>
        ))}
      </View>
    </>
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
  face: { width: 72, height: 100, borderRadius: 10, padding: 4 },
  faceMark: { fontSize: 38, fontWeight: '900' },
  label: { color: C.soft, fontSize: 15, fontWeight: '600' },
  targets: { flexDirection: 'row', gap: 8 },
  target: { flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 2, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  targetOn: { backgroundColor: C.gold, borderColor: C.gold },
  targetText: { color: C.cream, fontSize: 19, fontWeight: '800' },
  hand: { flexDirection: 'row', flexWrap: 'wrap', gap: 3, minHeight: 24 },
  mini: { minWidth: 21, height: 24, borderRadius: 4, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  miniText: { fontSize: 13, fontWeight: '800' },
});
