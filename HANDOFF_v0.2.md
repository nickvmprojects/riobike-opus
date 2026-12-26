# Motoputo handoff: v0.2 (feel of Road Rash 64, Leme to Leblon, traffic)

## State
One bike on the real seafront from Leme to Leblon (8.0 km), rideable both ways, with moving traffic, ramps, slides, flips, knockouts and ragdoll. No rivals, Hit button, race or finish yet.

## Decisions made in chat (these override BRIEF.md)
- **Wheelie:** rises gradually and tips over if left on.
- **Respawn:** just behind the main pack, never further back than the crash. Alone, where the rider ended up. Always 5 s.
- **Route 1 is Leme to Leblon:** Atlântica, Francisco Otaviano, Vieira Souto, Delfim Moreira. Otaviano is two-way in the game. Route 2 (Ipanema to São Conrado) overlaps it and needs a decision.
- **No health bars.** Hits drain balance, which refills in 4 s. If a hit empties it, that is a knockout: a high throw with arms out. Losing it alone is a low tumble.
- **Camera stays on the rider.** The original mostly follows the bike.
- **Traffic** about every 7 s (slider down to every 30 s; the original is about every 25 s).
- Hills are flattened to 2 m. A raised wheel costs 5% top speed.

## What was measured in the clips
| | Reference | v0.2 |
|---|---|---|
| Top speed | 126 mph starter bike, 140 to 175 mph later | 225 km/h (140 mph) |
| 0 to 160 km/h | 5 to 9 s | about 6 s |
| Down time after a crash | about 5 s | 5 s |
| Knockout throw | 2 to 3 m up at road speed | 2.7 m |
| Rider slide after a fast crash | about 100 to 140 m | 105 to 160 m |
| Rammed or crashed bike | several metres up, spinning | about 5 m |
| Hard slide | 125 to 78 mph in about 2 s, no fall | scrubs at a similar rate |
| Light hit | 0 to 4 mph lost, line kept | no speed lost |
| Flip with rider on | sometimes landed | landed about 45% |
| Race | 4.37 km in about 85 s | 8 km in about 2:30 (test bot) |

## Run and test
- Static files, no build step; needs a web server.
- `npm test` runs 19 checks without graphics.
- `node tools/build_route.mjs` rebuilds `data/leme_leblon.json`. `map/` is never written.

## Code
| Path | Job |
|---|---|
| `src/sim/` | The game without browser or graphics: `sim.js` steps and respawn, `rider.js` bike, wheelie, slide, balance, flip, crashes, `traffic.js` vehicles, `verlet.js` ragdoll and loose bike, `world.js` obstacles, `objects.js` shapes, `route.js` road space and cross-section, `tuning.js` values |
| `src/render/` | `scene.js` city, `trafficview.js` vehicles and tyre marks, `riderview.js`, `models.js`, `camera.js` |
| `src/main.js`, `src/input.js` | Loop, screens, recovery, tuning panel, touch |

`s` is metres from Leme and `d` metres sideways (+ inland). `u` is the same place on a full-width avenue: `toGround(u, b)` gives `d` where the road narrows (`b` = 1 on Otaviano). Lanes are at u = 4.1, 7.8 and 11.5.
A blow from another rider should call `disturb(amount, side, true)`; `flip()` is there for rammed riders.

## Worked
- Reading true speed off the clip's distance counter instead of guessing.
- One cross-section that squeezes, so physics, drawing and traffic agree on the narrow street.

## Failed or corrected
- Flips could never be landed until the unwanted second rotation was removed.
- Fast head-on hits were read as side swipes until the entry side was worked out from relative movement.

## Known limits
- Feel, frame rate and the earlier lost-graphics problem are unproven on the phone for this version. Far scenery is hidden beyond about 2.4 km to keep it light.
- The avenue's median is 4 m here (about 10 m in reality) so both directions stay in play. 30% of oncoming vehicles use the rider's inner lane.
- No sand shape named Copacabana in the data, so sand fills promenade to coastline.
- The route ends at a barrier in Leblon.

## Next: v0.3
Three rivals, punches, the Hit button, PIT and catch-up, tuned to the numbers above. The bottom right corner is reserved for Hit.
