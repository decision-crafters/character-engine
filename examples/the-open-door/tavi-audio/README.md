# Tavi Rook · Fighter Audio preview

Tavi's counter uses a short metallic catch. The catch belongs to the ReversalDef in state 900, so pressing the button alone makes no sound. Successful counters lead to Carry Through (1000) or the powered 14-hit follow-up (3100). Return Line (3000) has separate voice and SuperPause cues.

Use the original six-file Tavi kit from The Open Door and run this from the Character Engine root with Node 24.

```sh
npm run audio:pack -- examples/the-open-door/tavi-audio/profile.json /path/to/chars/od_tavi --out out/tavi-preview
```

The nine vocal clips continue Tavi's original opening-scene voice with Sound. The nine effects use a generated leather snap, filtered noise, resonant metal sounds and synthesized impacts. See the [Fighter Audio guide](../../../src/audio/README.md) for the profile format.

A scripted IKEMEN GO round against Kung Fu Man matched the original kit over 2,026 logged ticks, including a hit reaction, two normal reversals and a powered finish. Tavi won.

In a separate defeat test, Tavi started at full health with scripted inputs against CPU level 8 Kung Fu Man. The IKEMEN GO recording contained nine hurt reactions, one KO cry and no Tavi victory line. She stayed down in state 5150 through the end of the round.

Changing the CNS and SND changes the fighter's file hashes. The original kit's certification does not cover this preview.
