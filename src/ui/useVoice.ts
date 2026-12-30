import { ExpoSpeechRecognitionModule as Speech, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

const STOP_ON: Record<string, string> = {
  'not-allowed': 'Allow the microphone and speech recognition in Settings to use voice.',
  'service-not-allowed': 'Speech recognition is not available on this phone.',
  'language-not-supported': 'English speech recognition is not installed on this phone.',
  'audio-capture': 'The microphone is not available.',
  network: 'Speech recognition needs a connection.',
};
const RETRY_MS = 250;
/** Sessions that end faster than this without a result are failures, not silence. */
const QUICK_MS = 1000;
const MAX_QUICK_ENDS = 4;

/** Mic on/off. While on, listening restarts after every phrase or silence. Only `toggle` turns it on. */
export function useVoice(hints: string[], onPhrase: (alternatives: string[]) => void, onProblem: (why: string) => void) {
  const [on, setOn] = useState(false);
  const wanted = useRef(false);
  const stops = useRef(0);
  const startedAt = useRef(0);
  const quickEnds = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hintsRef = useRef(hints);
  useEffect(() => { hintsRef.current = hints; }, [hints]);

  const stop = useCallback(() => {
    stops.current++;
    wanted.current = false;
    setOn(false);
    if (timer.current) clearTimeout(timer.current);
    try { Speech.abort(); } catch { /* was not running */ }
  }, []);

  const listen = useCallback(() => {
    startedAt.current = Date.now();
    Speech.start({
      lang: 'en-GB',
      interimResults: false,
      maxAlternatives: 5,
      // Android 13+: one long session, no beep per phrase. iOS would hold back its
      // final result until the end, so there each phrase is its own session.
      continuous: Platform.OS === 'android' && Number(Platform.Version) >= 33,
      contextualStrings: hintsRef.current,
    });
  }, []);

  const start = useCallback(async () => {
    const asked = stops.current;
    try {
      if (!Speech.isRecognitionAvailable()) { onProblem(STOP_ON['service-not-allowed']!); return; }
      const { granted } = await Speech.requestPermissionsAsync();
      if (!granted) { onProblem(STOP_ON['not-allowed']!); return; }
      if (stops.current !== asked) return; // stopped while the phone was asking permission
      wanted.current = true;
      quickEnds.current = 0;
      setOn(true);
      listen();
    } catch {
      stop();
      onProblem(STOP_ON['service-not-allowed']!);
    }
  }, [listen, onProblem, stop]);

  useSpeechRecognitionEvent('result', (e) => {
    if (!wanted.current || !e.isFinal) return;
    const heard = e.results.map((r) => r.transcript).filter((t) => t.trim());
    if (heard.length === 0) return;
    quickEnds.current = 0;
    startedAt.current = 0;
    onPhrase(heard);
  });
  useSpeechRecognitionEvent('error', (e) => {
    const why = STOP_ON[e.error];
    if (wanted.current && why) { stop(); onProblem(why); }
  });
  useSpeechRecognitionEvent('end', () => {
    if (!wanted.current) return;
    quickEnds.current = Date.now() - startedAt.current < QUICK_MS ? quickEnds.current + 1 : 0;
    if (quickEnds.current >= MAX_QUICK_ENDS) {
      stop();
      onProblem('Listening keeps stopping. Tap the cards instead, or try the mic again.');
      return;
    }
    timer.current = setTimeout(() => {
      if (!wanted.current) return;
      try { listen(); } catch { stop(); onProblem(STOP_ON['service-not-allowed']!); }
    }, RETRY_MS);
  });

  useEffect(() => {
    // iOS goes "inactive" while the permission prompt shows: only background stops it.
    const sub = AppState.addEventListener('change', (s) => { if (s === 'background' && wanted.current) stop(); });
    return () => { sub.remove(); if (wanted.current) stop(); };
  }, [stop]);

  return { on, toggle: useCallback(() => { if (wanted.current) stop(); else void start(); }, [start, stop]), stop };
}
