# Fighter Audio

Use recorded or generated WAVs to give a fighter a voice, impact sounds and movement effects. Character Engine compiles the clips into an Elecbyte SND bank and connects them to the fighter's CNS states. Playback runs in the game. It needs no network connection or speech generator.

## Try Arin Vale

Use Node.js 24 from the repository root. Start with the original extracted six-file `od_arin` folder from The Open Door. Keep it intact for comparison.

```sh
npm run audio:pack -- examples/the-open-door/arin-audio/profile.json /path/to/chars/od_arin --out out/voiced
```

The command creates `out/voiced/od_arin` and refuses an existing destination. It copies DEF, CMD, AIR and SFF unchanged. Only CNS and SND differ. Try the result in a separate IKEMEN GO installation or a copy of your game.

This command expects a trusted, flat Character Engine export with the same basename for the folder and all six files, the original hit/guard bank, and no existing PlaySnd controllers. It cannot merge custom banks or resolve external state files. Always rebuild from the original kit.

For a new fighter, pass the loaded profile to the [MUGEN exporter](../exporters/mugen/README.md) instead of supplying the optional legacy `sounds` pair.

```js
import { loadAudio } from './src/audio/pack.ts';
import { compile } from './src/exporters/mugen/index.ts';

const audio = await loadAudio('my-fighter/profile.json');
const files = compile({ ...fighter, audio });
```

## Author a profile

Place each clip next to the JSON file. The cue name is the filename without `.wav`. Start with a letter and use letters, digits, underscores or hyphens. Supply integer PCM WAVs with a canonical 44-byte header, mono or stereo, 8 or 16 bits. For example, convert one take with FFmpeg.

```sh
ffmpeg -i take.wav -map_metadata -1 -fflags +bitexact -ac 1 -ar 44100 -c:a pcm_s16le call.wav
```

This example uses four clips and assumes state 200 contains a hit with an existing hitsound line. Look up the actual state numbers and timings in your exported CNS.

```json
{
  "format": "fighter-audio/1",
  "cues": { "hit": [5, 0], "guard": [6, 0], "heavy": [5, 1], "call": [10, 0] },
  "play": [{ "state": 200, "tick": 0, "cue": "call", "channel": 0 }],
  "contacts": [{ "state": 200, "hit": ["heavy"] }]
}
```

- **cues** maps each name to a unique SND group and item. Keep hit at 5,0 and guard at 6,0. The current browser exporter reads those two defaults only. Reserve 11,0 for the engine's optional KO cry named `ko`.
- **play** starts a cue on a state tick, even when an attack misses. Use channel 0 for speech and another channel for movement. Channels run from 0 through 15. Set `lowPriority` to true to skip a sound if the channel is busy. Avoid simultaneous starts on the same channel.
- **contacts** replaces existing numeric sound references in a state. Use one hit name for the entire state or one per hitsound line in order. Use `guard` for blocks and `flash` for the state's SuperPause sound. Contact effects follow the engine's collision result.
- **hurt** optionally names a low-priority voice cue in state -3 for the start of standard hit reactions 5000, 5010 and 5020.

## Review the sound in a match

Arin's [profile](../../examples/the-open-door/arin-audio/profile.json) uses nine vocal takes and ten effects. Sound generated the new takes using Arin's existing opening-scene voice and produced original effects. The impact mix layers short bass transients under selected hits. Only use audio and voices you have permission to distribute.

For the first comparison we replayed the same scripted button inputs against Kung Fu Man in IKEMEN GO on Linux, with stage music off. Compare the blocked dash, Exit Rush, two hit reactions, Second Wind, the 16-hit finish and the gap between the announcer and Arin's victory line. Arin won both runs.

In a separate full-health defeat test, Arin used scripted inputs against CPU level 8 Kung Fu Man on The Open Door stage. The rendered game audio contained eight hurt reactions, one KO cry (11,0) and no victory line for Arin. The three-hit finish launched him briefly above the camera. He landed, stayed down in state 5150 and the game announced the loss.

When reproducing this check, let the engine finish the round. A test harness that calls `endMatch()` on a fixed tick can interrupt a longer fight. Treat interrupted runs as incomplete even when a KO sound plays.

Recheck the final files with FightCheck and run the usual gameplay tests before distributing. A sound review does not certify a fighter or establish native MUGEN support.
