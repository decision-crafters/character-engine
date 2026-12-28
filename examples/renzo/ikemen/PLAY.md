# Renzo Sol and Renzo Tide for Ikemen GO

Copy the two folders inside `chars/` into the game's `chars/` folder. Each fighter has its own palette, move timing and computer controls. To include them in the character selection screen, add these lines under `[Characters]` in the active screenpack's `select.def`.

```ini
renzo_sol
renzo_tide
```

For a direct local two-player match, run the engine from the game directory. Use your platform's executable name.

```sh
./Ikemen_GO_Linux -p1 renzo_sol -p2 renzo_tide -s stages/stage0.def -rounds 1
```

Add `-p1.ai 8 -p2.ai 8` for a CPU match. The controls below assume Ikemen GO's default keyboard mappings. All attacks start from standing.

| Sol | Tide | Game button | P1 | P2 | Base damage |
| --- | --- | --- | --- | --- | --- |
| Jab | Jab | x | A | R | 42 |
| Cross | Cross | y | S | T | 68 |
| Body blow | Body blow | z | D | Y | 72 |
| Sun Flare | Tide Shot | a | Z | F | 82 |
| Blaze Step | Flash Step | b | X | G | 87 |
| Solar Rise | Riptide | c | C | H | 112 |

P1 moves with the arrow keys. P2 uses I, J, K and L. Hold back to guard. Try jab → cross → dash at close range. Press the next button as the previous punch connects. A blocked punch also allows a cancel. Each fighter can have one projectile on screen at a time. Tide fires lower, dashes faster and rises less high.

Tested in Quick VS on the Open Fighter Labs IKEMEN GO fork at `9097056ff36da9019ab7820e0e19892372ca1078` with the stock stage0 assets. The package contains the fighters only. Use a complete game installation with a screenpack and common sounds.

Each fighter includes its own hit and block sounds. The exported DEF targets MUGEN 1.1. Native MUGEN and Fighter Factory checks are pending.
