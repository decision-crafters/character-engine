FIRST LIGHT   /   PLAY THE ANIME CAST
=====================================

This pack uses the illustrated First Light roster and a custom stage.
The engine is separate. Use a complete Ikemen GO
installation with its default screenpack and common game assets.

INSTALL

1. Close the game. Back up any matching files, especially an older renzo_sol
   folder or shrine stage. Extract this archive outside the game first.
2. Copy the three folders inside chars into the game's chars folder.
   Copy shrine.def and shrine.sff from stages into the game's stages folder.
3. Copy play.py and Play.cmd beside your Ikemen GO executable if you want
   the optional launcher. No other installation is required for manual play.

QUICK PLAY

The launcher requires Python 3.9 or later. On Windows open Play.cmd. On
Linux run python3 play.py from the game directory. For an unusual executable
name use python3 play.py --game ./YOUR_EXECUTABLE.

Solo        Pick your fighter and challenge a CPU opponent.
Versus      Play with a second person on the same computer.
Watch       Pick any two fighters and watch both CPUs play.
Ladder      Renzo fights Sable. The winner faces Bennu. Two new results
            files are saved in the game folder when both matches run.

These are one-round matches with full life. CPU level defaults to 8.
For an easier match use python3 play.py --mode solo --cpu 3.
The program launches the fights directly. The story is in the separate film.

PLAY FROM THE CHARACTER SELECT SCREEN WITHOUT PYTHON

Back up the active screenpack's select.def, usually in data/. Add the
following three lines inside the existing [Characters] section.

renzo_sol, stages/shrine.def
fl_sable, stages/shrine.def
fl_bennu, stages/shrine.def

Inside the existing [ExtraStages] section add this line.

stages/shrine.def

Restart Ikemen GO. Pick a mode and select a fighter. Alternatively launch
a direct solo match from the game folder, using your own executable name.

./Ikemen_GO_Linux -p1 fl_sable -p2 fl_bennu -p2.ai 4 -s stages/shrine.def -rounds 1

DEFAULT KEYBOARD CONTROLS

Player 1 uses the arrows. Player 2 uses I J K L. Hold back to block, up to
jump and down to crouch. Attack from standing. The buttons are mapped as
follows on the tested build. Custom screenpacks may change the bindings.

 P1   P2   Button   Renzo Sol     Sable            Bennu
 A    R      x      Jab           Claw             Talon
 S    T      y      Cross         Palm Strike      Wing Strike
 D    Y      z      Body Blow     Low Slash        Low Ember
 Z    F      a      Sun Flare     Moon Arc         Fire Plume
 X    G      b      Blaze Step    Fox Rush         Phoenix Rush
 C    H      c      Solar Rise    Crescent Rise    Sun Ascension

Try A then S then X as each strike connects. Z fires a projectile. C
launches an opponent at close range.

NOTES

The illustrated sprites are based on the layered Character Engine artwork.
All three use a lower jump arc for this 16 by 9 stage. The two new fighters
share animation timing and some poses across related states. They are
playable prototypes, and competitive balance is still open.

Tested with Decision Crafters Ikemen GO 9097056 on Linux. Windows launcher
and native MUGEN compatibility have not been tested.

https://github.com/decision-crafters/Ikemen-GO
https://github.com/decision-crafters/character-engine
