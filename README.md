# Alter Egos: character select

A fighting-game character select for the *Alter Egos* trailer by William Yao. Eighteen classmates appear as their alter egos, under their alter ego names: each has an idle loop and a "selected" move.

**Play it** (in the colours of the *Alter Egos* poster):
- Landscape: https://thewilliamyao.github.io/alter-ego-select/
- Vertical, for vertical video: https://thewilliamyao.github.io/alter-ego-select/poster.html

Earlier looks:
- [Landscape, green](https://thewilliamyao.github.io/alter-ego-select/index-v1.html)
- [Vertical, green](https://thewilliamyao.github.io/alter-ego-select/poster-v1.html)
- [Vertical, laid out like the *Alter Egos* poster](https://thewilliamyao.github.io/alter-ego-select/poster-v2.html)

![Alter Egos character select](preview.jpg)

![Alter Egos character select, vertical version](preview-poster.jpg)

## Controls

| Action | Keys and mouse |
|---|---|
| Move the cursor | Arrow keys, or hover over a card |
| Select a fighter | Enter, or click (plays their move) |
| Back | Esc, right-click, or click or tap the picked fighter again |
| Switch fighters | Click or tap another fighter |
| The show's tickets | After a pick, click or tap the date banner (opens the Eventbrite page) |
| Random fighter | The ring's centre |
| Hide the hints | H |
| Replay the intro | R |
| Fullscreen | F |
| Sound on or off | M, or the speaker button in the bottom right corner |

Add `?start=gwen` or `?start=7` to the address to open on a fighter.

## How it's built

- One HTML page; there's no build step.
- The fighters are transparent videos: VP9 with alpha for Chrome and Firefox, HEVC with alpha for Safari.
- The music and sounds are synthesized in Web Audio. The announcer's voice is Kokoro, an open text-to-speech model. Browsers start sound with your first click, tap or key press.
