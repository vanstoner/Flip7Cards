import { useKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { currentPlayer, roundScore, total, type Game } from '../engine/game';
import { cardOf, CHARACTERS, describe, flip, give, nextRound, PERSON, stay, step, takers, yourCall, type Play } from '../engine/play';
import { Button, Face, Targets } from './parts';
import { ASK, Over, Row } from './Table';
import { C } from './theme';
import type { PlayControls } from './usePlay';

const PACE_MS = 1000;
/** Quicker once you are out and only watching. */
const WATCHING_MS = 500;

export function PlaySetup({ c }: { c: PlayControls }) {
  return (
    <View style={s.root}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.scroll}>
        <Text style={s.heading}>You against three</Text>
        <TextInput value={c.me} onChangeText={(me) => c.save({ me })} placeholder="Your name" placeholderTextColor="#6B7E86" accessibilityLabel="Your name"
          autoCapitalize="words" autoCorrect={false} maxLength={16} returnKeyType="done" style={s.input} />
        {CHARACTERS.map((x) => (
          <View key={x.name} style={s.character}>
            <Text style={s.name}>{x.name}</Text>
            <Text style={s.soft}>{x.about}</Text>
          </View>
        ))}
        <Text style={s.soft}>Dealt from the full 94-card deck. They count cards, as you can, but never see what comes next.</Text>
      </ScrollView>
      <View style={s.foot}>
        <Targets target={c.target} onChange={(target) => c.save({ target })} />
        <Button label="Deal" color={C.green} onPress={c.start} style={s.start} />
      </View>
    </View>
  );
}

export function PlayTable({ c, play, game }: { c: PlayControls; play: Play; game: Game }) {
  useKeepAwake();
  const { change } = c;
  const playing = game.phase === 'playing';
  const mine = yourCall(play, game);
  const current = currentPlayer(game);
  const me = game.players.find((p) => p.id === PERSON)!;
  const pace = me.status === 'active' ? PACE_MS : WATCHING_MS;
  useEffect(() => {
    if (!playing || mine) return;
    const timer = setTimeout(() => change(step), pace);
    return () => clearTimeout(timer);
  }, [play, playing, mine, pace, change]);

  const last = play.moves.at(-1)!;
  const card = play.asking ?? cardOf(last);
  const lead = Math.max(...game.players.map(total));
  const event = play.asking ? 'You flip a card to give away' : describe(play.moves) || `Round ${game.round}`;
  const turn = !current ? '' : mine ? 'Your turn' : `${current.id === PERSON ? 'You' : current.name}${game.flip3 ? `: flip ${game.flip3.left} more` : current.id === PERSON ? ' get a card' : ' to play'}`;

  return (
    <View style={s.root}>
      <ScrollView style={s.root} contentContainerStyle={s.rows}>
        {game.players.map((p) => (
          <Row key={p.id} p={p} dealer={p.id === game.dealer} current={p.id === current?.id} leading={!playing && lead > 0 && total(p) === lead} disabled onPress={() => {}} />
        ))}
      </ScrollView>
      <View style={s.pad}>
        <View style={s.event}>
          <Face card={card} />
          <View style={s.root}>
            <Text accessibilityLiveRegion="polite" numberOfLines={2} style={s.eventText}>{event}</Text>
            <Text style={s.soft}>{turn}</Text>
          </View>
        </View>
        {!playing ? <Over game={game} onNext={() => change(nextRound)} onRematch={c.start} onChange={c.leave} change="Change name or target" />
          : play.asking ? (
            <>
              <Text style={s.name}>{ASK[play.asking]}</Text>
              <View style={s.choices}>
                {takers(game, me, play.asking).map((id) => game.players.find((p) => p.id === id)).map((p) => p && (
                  <Button key={p.id} label={p.id === PERSON ? 'Yourself' : p.name} hint={`Give to ${p.name}`} color={play.asking === 'freeze' ? C.ice : C.gold} ink={C.ink} style={s.choice}
                    onPress={() => change((x) => give(x, p.id))} />
                ))}
              </View>
            </>
          ) : (
            <View style={s.choices}>
              <Button label="Flip a card" color={C.gold} ink={C.ink} disabled={!mine} style={s.big} onPress={() => change((x) => (yourCall(x) ? flip(x) : x))} />
              <Button label={me.status === 'active' ? `Stay: bank ${roundScore(me)}` : `Banked ${roundScore(me)}`} hint="Stay" color={C.green} disabled={!mine} style={s.big} onPress={() => change(stay)} />
            </View>
          )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16, gap: 10 },
  heading: { color: C.cream, fontSize: 24, fontWeight: '800' },
  input: { minHeight: 50, borderRadius: 12, backgroundColor: C.cream, color: C.ink, paddingHorizontal: 14, fontSize: 18 },
  character: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.row, borderRadius: 12, paddingHorizontal: 14, minHeight: 50 },
  name: { color: C.cream, fontSize: 18, fontWeight: '700' },
  soft: { color: C.soft, fontSize: 15 },
  foot: { padding: 16, gap: 10, backgroundColor: C.panel },
  start: { minHeight: 56 },
  rows: { padding: 10, gap: 6 },
  pad: { backgroundColor: C.panel, padding: 12, gap: 10, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  event: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 104 },
  eventText: { color: C.cream, fontSize: 19, fontWeight: '800' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { flexGrow: 1, minWidth: '45%' },
  big: { flex: 1, minHeight: 60 },
});
