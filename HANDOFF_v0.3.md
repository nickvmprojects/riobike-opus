# Motoputo handoff: v0.3 (rivals, fighting, races, portrait)

## State
A full race from Leme to Leblon (8.0 km) against 3 rivals (slider: 0 to 7), with punches, kicks, back-wheel pushes, catch-up, dense traffic, start, finish and results. Plays upright and sideways. No weapons, police, pedestrians, grudges between races or music yet.

## Decisions made in chat (these override BRIEF.md)
- **Portrait play is allowed.** There is no "rotate your phone" screen and no landscape lock.
- **Wheelie** rises gradually and tips over if left on.
- **Respawn** always takes 5 s. Riders come back just behind the main pack, never further back than the crash, at about 70% of the pack's speed.
- **Route 1 is Leme to Leblon.** Route 2 (Ipanema to São Conrado) overlaps it and needs a decision.
- **No health bars.** Hits drain balance, which refills in 4 s. A hit that empties it is a knockout with a high throw.
- **Feel** is matched to the user's Road Rash 64 clips: 225 km/h, 0 to 160 in about 6 s, sliding falls of 105 to 160 m, flips with the rider on that can be landed.
- **Camera stays on the rider.** The avenue's median is 4 m, and 30% of oncoming vehicles use the rider's inner lane.
- **Traffic** is about one vehicle every 3 s (was 7).

## Measured by the automated checks
| | v0.3 |
|---|---|
| Winning time | 145 to 149 s |
| Pack together (3 of 4, or 5 of 8, within about 3 s) | 96 to 100% of the race |
| Same light push at back wheel / middle / front | 60% / 0% / 0% fall |
| Quick hits to knock out | 6 |
| Unforced crashes per rider per race | 0.8 |
| Crashes caused by others, per rider per race | 3.0 |
| Rival within 30 m of the player | about 73% of the race |

## Run and test
- Static files, no build step; needs a web server.
- `npm test` runs 28 checks without graphics.
- `node tools/build_route.mjs` rebuilds `data/leme_leblon.json`. `map/` is never written.

## Code
| Path | Job |
|---|---|
| `src/sim/fight.js` | Bikes touching, back-wheel pushes, punches, kicks, wreckage on the road |
| `src/sim/rivals.js` | The cast (`CAST`: name, skill, boldness, meanness, look) and how rivals drive and attack. They use the same controls as the player |
| `src/sim/sim.js` | Steps, race start and finish, order, catch-up (`together`), respawn place, crash log |
| `src/sim/rider.js`, `traffic.js`, `verlet.js`, `world.js`, `objects.js`, `route.js`, `tuning.js` | Bike and crashes, vehicles, ragdoll, obstacles, shapes, road space, values |
| `src/render/` | City, vehicles, riders, camera |
| `src/main.js`, `src/input.js`, `style.css` | Loop, screens, results, tuning panel, touch, both layouts |

`s` is metres from Leme, `d` metres sideways (+ inland), `u` the same place on a full-width avenue (see `route.js`).
`sim.log` holds every crash: who, by whom, how and into what. It is ready for grudges.

## Worked
- Rivals plan where they will be sideways when they reach each vehicle, and change their mind less the closer it gets. Unforced crashes fell from about 4 per rider to 0.8.
- One contact rule for everyone: only where a touch lands and the speed difference matter.

## Failed or corrected
- Rivals first dithered behind cars and overshot their line.
- Catch-up based on 90 m was too loose; 45 m keeps rivals in reach.

## Known limits
- Feel, difficulty, frame rate and touch comfort are unproven on the phone, most of all with 7 rivals.
- Traffic exists only around the player.
- Rivals do not use wheelies or ramps.
- Riding back toward Leme works, but a crash turns you round to the race direction.

## Next, by the brief
The rest of Stage 3 (finished Copacabana art and sound, seven rivals as standard), then Stage 4: weapons, police, pedestrians, personalities and grudges.
