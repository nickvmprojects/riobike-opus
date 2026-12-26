# Motoputo handoff: v0.1.1 (Stage 1, the ride)

## State
One bike on the real Copacabana avenue, rideable both ways, with parked vehicles, ramps, crashes, ragdoll, respawn, basic sound, settings and a tuning panel. No traffic, rivals, Hit button, race or finish yet. Waiting for feedback before Stage 2.

## Changes to the brief agreed in chat (these override BRIEF.md)
- **Wheelie (sections 4 and 6):** it is not instant and does not balance itself. The front wheel rises gradually, and the bike tips over backwards if it is left on too long. Climb height grows with the lift.
- **Respawn (sections 8 and 9):** crashed riders come back near the other riders, not at the crash, to help catch-up. Coded and tested as "just behind the main pack, never further back than the crash". Alone, the rider returns where the ragdoll ended up.
- A raised wheel costs about 5% top speed. Hills on this route are flattened to 2 m. Untagged seafront buildings get 10 to 13 floors. The finish hook is a gentle crossing, still to be drawn in Stage 3.

## Run and test
- Static files, no build step. ES modules need a web server (not file://).
- `npm test` runs 15 checks without graphics (Node 22, nothing to install).
- `node tools/build_route.mjs` rebuilds `data/copacabana.json` from `map/`. `map/` is never written.

## Code
| Path | Job |
|---|---|
| `src/sim/` | The game, with no browser or graphics. `sim.js` fixed 120 steps/s and respawn choice, `rider.js` bike, wheelie, balance, contact and crashes, `verlet.js` ragdoll and loose bike, `world.js` obstacles and placement, `objects.js` shapes, `route.js` road space and surfaces, `tuning.js` values |
| `src/render/` | `scene.js` avenue, city, hills, `models.js` vehicles and props, `riderview.js` bike and body, `camera.js` chase camera |
| `src/input.js` | Touch to plain intents (steer, brake, toggles) |
| `src/main.js` | Loop, screens, tuning panel |

Road space: `s` metres from Leme, `d` metres sideways (+ inland). Carriageway centres are d = +11 (to the fort) and -11 (to Leme).
Climbing is decided only from an object's side outline (`prof` in `objects.js`), never its type.
Obstacles already carry `vx, vz`, and contacts use relative speed, ready for traffic.

## Tuning values (defaults)
steer 1, leanSpeed 8, grip 1, topSpeed 140 km/h, accel 10, brake 13, wheelieRise 1.0 s, wheelieHold 2.4 s, climb 1.0 m, jump 1, recovery 1.5 s, toughness 1, crashSpeed 5 m/s, launch 1, gravity 11, camDist 5.4, camHeight 2.3, camFov 66.
Sliders for PIT, hits, traffic, aggression and catch-up arrive with those features.

## Worked
- Reading only the outline shape made bonnets, planks and barriers ramps, with trucks, vans and car sides as walls, at 8 to 37 m/s.
- One axis down the median for both carriageways, which removed the route's 7 m hook.

## Failed or corrected
- Kerbs launched the bike until jump strength was limited by the height climbed.
- `elevation.bin` marks part of the bay as land. The coastline now decides what is sea.

## v0.1.1 fixes
- Reported on the phone: the 3D picture turned solid blue after starting a ride while the game kept running. That matches a lost WebGL context, reproduced by forcing one. The trigger on that phone is still unknown.
- Now: auto graphics start without antialiasing at up to 1.5x, a lost context switches to safe mode (1x, no shadows), pauses and restores, or offers Reload. After two losses fullscreen is no longer requested. Changing Graphics in Settings clears all of this.
- Resizing the canvas happens only right before drawing (it used to wipe finished frames, seen as flicker).
- Overlapping building boxes are trimmed in the data tool. The near plane is 0.4 m.
- Errors show an on-screen box with version, graphics chip and sizes.

## Known limits
- Not run on a real phone: feel, touch comfort, sound and frame rate are unjudged.
- A clean solo ride takes about 105 s, under the 2 minute minimum. Settle in Stage 3 with traffic and the pack.
- No beach shape named Copacabana in the data, so sand fills promenade to coastline.
- The last 200 m keeps the two-carriageway layout, which is simpler than the real street.
- Parked vehicles do not move when hit. Fallen bikes are not yet hazards to others.

## Next: Stage 2 (v0.2)
Traffic, three rivals, catch-up, PIT and Hit. The bottom right corner is reserved for Hit.
