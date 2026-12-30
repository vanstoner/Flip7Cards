# Flip7Cards

A fast, tap-or-talk scorer for games of Flip 7, for Android and iOS.

Unofficial fan project. Not affiliated with or endorsed by USAopoly, Inc. / The Op,
who own the Flip 7 trademark. You need the real card game to play.

## Install on Android

Download the `.apk` from [Releases](https://github.com/vanstoner/Flip7Cards/releases) on the phone and
open it. `beta` is the newest pull request; it installs beside the released app with its own data.

## Scoring a game

- **Players:** type a name, press return, repeat. Pick 100, 200 or 300 and start.
- **Seats and dealer:** drag a name by its handle to match how you sit, and tap *Deal* for who deals first.
  The player below the dealer gets the first card, and the deal moves down one each round.
- **Cards:** tap what was dealt. The turn moves on by itself; tap a player to give them the card instead.
  Turn off *Auto next* to enter one player's cards in a row.
- **A second copy of a number** busts the player for the round, unless they hold a Second Chance.
- **Stay** and **Freeze** bank the score at once. Seven different numbers ends the round, with 15 extra.
- **Undo** steps back as far as you like, through rounds and into setup.
- **Abort** drops a game without counting it. **Stats** keeps every finished game, with wins, highest bank and
  highest finish for each name.
- **Voice:** tap the mic and say "seven", "Sam seven", "plus four", "times two", "stick", "freeze Sam",
  "flip three Bob", "second chance" or "undo". Table talk is ignored, and a phrase it does not fully understand
  changes nothing. The mic goes off when the round ends: tap it again for the next one.

A tie at the target plays another round (the rulebook does not cover ties).

## Privacy

No account, ads, analytics or server. Names and scores stay on the phone. While the mic is on, the phone's
own speech service (Google or Apple) turns speech into text and may use the internet to do so.

## Developing

Work is tracked as [stories in the issues](https://github.com/vanstoner/Flip7Cards/issues).
The workflow, rules and commands are in [AGENTS.md](AGENTS.md).
