# Flip7Cards: instructions for agents

Tap-or-talk scorer for the Flip 7 card game. One scorekeeper, one phone, no account, no server.
Play mode (`play.ts`) deals the same moves from a seeded deck for one person and three computer players.
React Native + Expo (one codebase, Android and iOS), TypeScript strict. Rob is Product Owner and
the only approver.

## Invariants: stop and ask before breaking one

1. **State is a fold over the list of moves** (`src/engine`). No score, turn or status is stored.
   Undo drops the last move. A new action is a new `Move`, never a side effect on state.
   Finished games are the one record kept apart (`history.ts`): undoing a win takes its game out.
2. **The engine is pure TypeScript.** No React, React Native, Expo, clock or randomness (lint enforces it).
   The caller supplies seeds and times. Computer players may use the pile's contents, never its order.
3. **Rules follow the publisher's ruleset 3.1.** Our one ruling: a tie at the target plays another round.
4. **Voice never guesses.** A phrase with an unknown word changes nothing; one naming no card is ignored.
5. **No accounts, analytics or network calls of our own.** Names stay on the device.
6. **No publisher artwork or logo.** Card designs are ours; the "unofficial" note stays.

## Workflow

1. **Story first.** No code without an issue holding numbered acceptance criteria (story form).
   A change of scope edits the issue first.
2. **One branch per story** (`story/<n>-slug`), one PR, `Closes #n`. Nothing goes straight to `main`.
   Stack a PR on the one it depends on; do not wait.
3. **Tests come with the code.** Rules: a unit test per criterion. Behaviour on screen: a browser test.
   A bug fix starts with a failing test.
4. **Run `npm run verify` and `npm run e2e` before pushing**; paste results in the PR.
5. **CI must be green.** It builds the APK, runs it on an emulator, then publishes the `beta` pre-release.
   Open a PR as draft to run the cheap checks only.
6. **Rob approves by merging, or by saying so in chat.** A push to `main` publishes a release.
   A user-visible change bumps `version` in `app.json`.
7. Every commit ends with `Refs: #n` (CI checks).
8. Report partial work as partial. Report only what you verified.

## Commands

```bash
npm run verify     # unit tests, typecheck, lint
npm run e2e        # build for web and drive it in Chromium at phone size
npm run bundle     # Android and iOS bundles
npx expo run:android   # or run:ios; Expo Go lacks the speech module
```

Add packages with `npx expo install`. Check `https://docs.expo.dev/versions/v<sdk>.0.0/` before using
an Expo API: they change every SDK. `android/` and `ios/` are generated; configure through `app.json`,
`app.config.js` and plugins.

## CI rules learned in coaching-app

- Test every gate against good input too: most red builds there were gates rejecting a correct app.
- Prove the artifact that ships: the smoke test installs the same APK that gets published.
- Never cancel a job that is publishing. Only build jobs are superseded.
- Print `WHY THIS JOB FAILED` as the last thing a gate says.
- Actions are pinned by commit SHA. Jobs get read-only tokens unless they publish.
