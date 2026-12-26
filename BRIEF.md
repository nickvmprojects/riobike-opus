# Motoputo: build brief

A motorbike combat racer set in Rio de Janeiro. The title is **Motoputo**.

You are building a 3D motorbike racing game for mobile browsers, in the spirit of Road Rash 64. It must be an original game: no names, characters, logos, music or assets from Road Rash or any real brand.

Work only in the repository you were given. Don't look at my other repositories.

---

## 1. What the game is about

The fun is **collision chaos**: weaving through traffic at speed while making other riders crash. **The race is only a front for that.** It exists to keep a pack of bikes moving fast, close together, through dangerous places.

The signature move is the **PIT manoeuvre**: a light, well-placed sideways push on a rival's back wheel that makes them lose control and fall.

When two design goals conflict, decide in this order:

1. The bike feels great to steer.
2. The pack stays close together and collisions are physical, varied and funny.
3. Dodging traffic is tense and readable.
4. Racing fairness and realism.

**Everything must feel emergent.** The game never points out, rewards on the spot or helps me perform a move. No aiming cues, highlights, prompts, "takedown!" pop-ups or hidden aim assist. I discover what works by seeing how bikes react.

**Time never slows down.** No slow motion, freeze frames or cutaway replays.

**There are no health bars, hit points or accumulated damage, for anyone.** Riders crash because they lost balance or hit something, never because a number reached zero.

---

## 2. How to work with me

- I work from an Android phone. Keep replies short. Give commands ready to paste, one line each, with real values filled in.
- Build in the stages in section 13. **Stop at the end of each stage and wait for my feedback.**
- Before each stage, give me your plan plus any better ideas or options. Start building only when I say "build it".
- Don't wait on questions. State the assumption you'd make for each open point, and I'll correct the ones I disagree with.
- Within a stage I've approved, make small decisions yourself and list them at the end.
- Test everything you can before handing over (section 12). Say plainly what you could not test.
- Show the version number on the title screen, starting at v0.1.
- End each stage with a handoff file named with the version, such as `HANDOFF_v0.1.md`: current state, how the code is organised, tuning values, what worked, what failed, and what's next.

---

## 3. Platform and tech

- **Target:** Android Chrome, landscape, touch. Design for phones first. Desktop keyboard support comes later, so keep input separate from game logic.
- **Rendering:** Three.js, stored in the project rather than loaded from a CDN.
- **Physics:** write a custom bike model and a simple custom ragdoll. If you think a library would be clearly better, make the case before using one.
- **Hosting:** static files only, no server code. Use relative paths so the game works from a subfolder of my website.
- **Simulation:** fixed timestep, independent of frame rate, and able to run without graphics for automated tests.
- **Performance:** aim for 60 fps on a mid-range Android phone and never drop below 30. Use instancing for traffic, people and buildings, load the map in chunks along the route, and pool objects.
- **Loading:** under 10 seconds on 4G for the first race.
- **Fullscreen:** offer fullscreen with landscape lock. In portrait, show a "rotate your phone" screen.
- **Saves:** use browser storage, and handle it being empty or unavailable.

---

## 4. Controls

Keep these as simple as possible. **The player's attention belongs on moving left and right.**

| Control | Type | Position | What it does |
|---|---|---|---|
| Steer | Hold and slide, analogue | Left thumb, anywhere on the left half | Leans and steers the bike |
| Gas | **Toggle** | Right side | On: accelerates by itself. Off: coasts and slows gently |
| Wheelie | **Toggle** | Right side | Raises or lowers the front wheel |
| Brake | Hold | Right side | A stronger version of turning the gas off: same straight, stable slowdown, just much quicker. Gas resumes on release if it was on |
| Hit | Tap | Right side, largest button | Attacks the nearest rider in reach |

- Gas switches on by itself at the start and after every respawn.
- Toggles must show their state clearly, using both light and shape.
- **One Hit button.** The game picks the side automatically. It punches when a rival is alongside, kicks when they are slightly wider, and swings a weapon if one is held.
- Braking never locks a wheel or causes a fall by itself.
- Steering eases in and self-centres, and is less twitchy at high speed. Include a sensitivity setting.
- Support several simultaneous touches. Block page scrolling, zooming and text selection.
- Buttons must be big and easy to find without looking. Keep the middle of the screen clear.

---

## 5. Bike physics

Forgiving to ride, spectacular when it goes wrong.

**Riding**
- The bike leans into turns, and lean and speed set the turning radius.
- Grip varies by surface: asphalt, cobblestone, sand, wet patches and tram rails.
- Hills matter: slower uphill, faster downhill, airborne over crests.
- The bike absorbs kerbs and small bumps. Ordinary riding never causes a random fall.
- Top speed should feel fast. Use camera pull-back, a widening view, wind and close scenery.

**Balance (replaces health)**
- Each bike has a stability state that disturbances reduce and that recovers fully within about 1.5 seconds.
- Low stability shows only through the bike and rider themselves: a visible wobble, on me and on rivals. No meter.
- A big enough disturbance causes a fall. Several quick ones can add up, but nothing carries over once the bike recovers.

**Same rules for everyone.** Rivals and police use the same physics as the player, so anything I can do to them can happen to me.

---

## 6. Wheelies and ramps

With the front wheel raised, the bike can ride up onto reasonable obstacles and use them as ramps.

- **Decide by geometry, not by object type.** Look at the height and slope of the surface at the point of impact.
- **Works:** kerbs, planks, low barriers, rubble, and the bonnet or boot of a normal car, then over its roof.
- **Doesn't work:** walls, trucks, buses, vans, and the tall side of a car. These cause a normal crash.
- As a starting rule, the front wheel can climb a surface up to roughly 1 metre high at the impact point, given enough speed. Tune from there.
- Without the wheelie, only kerbs and real ramps are safe. Hitting a car means a crash.
- The wheelie balances itself. The cost is reduced steering and much lower stability against a side push.
- Landings depend on angle: a straight landing is fine, a sideways one causes a wobble or a fall.
- Place some deliberate ramp opportunities along each route, such as parked cars, construction planks and loading ramps.

---

## 7. Fighting

**PIT manoeuvre: the most important mechanic after steering**
- Triggered purely by contact physics: my front wheel or side pushes sideways on the rear section of a rival's bike.
- The push makes the rival's back wheel slide out. **A light touch in the right place beats a heavy ram in the wrong place.**
- It works best at similar speeds. The rival wobbles, can sometimes save it, and otherwise falls.
- A sloppy attempt unsettles me too.
- Don't signal when I'm in a good position. The rival's wobble is the only feedback.

**Hits and weapons**
- Punches, kicks and weapons do no damage. They exist to **push riders and break their balance**.
- Their real use is shoving someone into traffic, a wall, a parked car or another rider.
- I can grab a rival's weapon by hitting at the right moment as they swing. They can do the same to me.
- Three weapons, each with its own reach, push and swing speed:
  - **Pool cue:** long reach, light push, medium speed. Good for poking at a distance.
  - **Bate-bola:** the ball on a cord, tied to a short stick, carried by Rio's bate-bola carnival characters. Slow wind-up, wide arc, biggest push. The ball and cord should move physically.
  - **Tire iron:** short reach, quick, firm push.

**Close passes and lane splitting**
- Squeezing past traffic gives a marginal speed gain only, around 1 to 2% for about a second. It should be barely noticeable and never a strategy.

**After the race**
- The results screen can list who crashed whom, and into what. Show nothing about it during the race.

---

## 8. Crashes and respawns

- In a crash, rider and bike separate and both go flying as physics objects, keeping their momentum.
- Riders are ragdolls. Aim for slapstick: no blood or gore.
- **The camera is always fixed on my rider, not the bike.** While riding, that's a normal chase view. In a crash it stays with the rider, so I can watch the ragdoll fly through the city, bounce off things and land. Keep the view smooth and stop buildings from blocking it.
- Launches should be big enough to enjoy: a fast crash can throw a rider a long way, over cars and down hills.
- **Respawn takes 2 to 5 seconds, scaled by severity.** A low-speed slide is about 2. A head-on with a bus is 5.
- Respawn on the road near the crash, facing the right way, in a clear gap, already rolling, with about 1.5 seconds of protection.
- Fallen bikes and riders stay on the road as hazards until they respawn, so pile-ups can happen.
- Rivals follow the same rules.

---

## 9. Rivals, police, traffic and people

**Keeping the pack together: essential**
- Bikes near the front are slower, and bikes near the back are faster. This applies to everyone, including me.
- Base it on race position and on distance from the middle of the pack, changing smoothly. As a starting point, first place has about 8% less top speed and last place about 12% more. Tune from there.
- Someone who crashed should be back among other bikes within about 20 to 30 seconds.
- **Target:** for most of a race, at least 5 of the 8 riders are within about 3 seconds of each other, and I almost always have a rival in reach or in sight.
- Never teleport anyone. Speeds should still look believable.
- Finishing first should still be possible and satisfying, but leading means being hunted.

**Rivals: 7 per race**
- Their priorities, in strict order:
  1. Avoid traffic and obstacles.
  2. Race well.
  3. Attack, when it's safe and useful.
- They fight each other as well as me, and will use PIT manoeuvres and traffic.
- They make believable mistakes. They must never look scripted or aim to crash.
- Each has a name, look, bike and personality. Vary aggression, bravery in traffic, skill and favourite weapon.
- **Grudges carry over between races.** Someone I knock down will come after me later. Leaving someone alone or taking out their enemy can cool things down. Show this through short pre-race lines, gestures and how they ride, not with icons over their heads.

**Police**
- I notice them by siren and flashing lights, not by a warning on screen.
- Motorbike officers join some races and chase whoever is causing trouble.
- If an officer reaches me while I'm down or nearly stopped, I'm busted and the race ends.
- They can be outrun, knocked over or led into traffic.

**Traffic**
- Drive on the right, as in Brazil. Include oncoming lanes wherever the real road has them.
- Mix cars, taxis, vans, city buses, trucks and delivery motorbikes, all generic designs.
- Traffic follows lanes, brakes, signals and sometimes changes lane, always readably.
- Leave a passable gap at all times, including when splitting lanes.
- Vary density by region, and make it adjustable.

**Pedestrians**
- Adults only, placed where they make sense: beachfront pavements, crossings, squares, kiosks and viewpoints.
- Most dive out of the way. If hit, they tumble like cartoon ragdolls, then get up and shout or shake a fist.
- Hitting one costs me balance and speed, so it's never a good strategy.

---

## 10. Rio map

Use real map data for road layout and hills. It doesn't need to be exact, but someone who knows the city should recognise where they are.

**Data**
- The map data is **already downloaded and processed** in this repository's `map/` folder. Start with `map/README.md`, which explains the files, units and coordinates.
- It comes from OpenStreetMap (roads, coastline, water, parks, buildings) and open elevation data (hills).
- Don't download it again, and don't call any map service, during the build or while the game runs.
- If something is missing or looks wrong, tell me. Don't quietly invent a replacement.
- Leave the files in `map/` unchanged. Write anything you derive from them to another folder.
- Show "© OpenStreetMap contributors" in the credits, plus the elevation credit given in `map/README.md`.

**Adapting the roads**
- Keep real curves, junctions and slopes. Widen the roads for racing and smooth awkward corners.
- Block side streets with believable things, such as barriers, parked buses or street markets.
- Fill in buildings with generic blocks that match each area's height and style.
- Hand-build simple versions of key landmarks and the mountain silhouettes.

**Race routes.** Use the real lengths from the map data, then trim or adjust so a good race lasts **2 to 4 minutes**. That's roughly 3.5 to 6.5 km.

| # | Race | Rough route | Character |
|---|---|---|---|
| 1 | Copacabana | Leme to the Copacabana fort along Av. Atlântica | Flat, wide and fast. Wave-pattern promenade, kiosks and crowds. Good first race |
| 2 | Ipanema to São Conrado | Beachfront through Leblon, then Av. Niemeyer | Easy start, then a narrow cliff road above the sea with oncoming traffic |
| 3 | Lagoa | Around the lagoon | Long sweeping curves, high speed, mountain views |
| 4 | Flamengo to Urca | Aterro do Flamengo, Botafogo bay, Praia Vermelha | Expressway with heavy traffic, then tight streets. Sugarloaf ahead |
| 5 | Santa Teresa to Lapa | Winding hill streets down to the arches | Narrow, steep, cobblestones, tram rails, blind corners |
| 6 | Tijuca forest | Vista Chinesa down to Jardim Botânico | Downhill hairpins in the jungle. Little traffic, some cyclists and hikers |

---

## 11. Look, sound and screens

- **Style:** chunky N64-era low-poly models with small textures, plus modern lighting, clean edges and a long draw distance. No heavy fog.
- **Colour:** bright, sunny and saturated. Give each race a fixed time of day, such as morning in Copacabana, sunset in Ipanema and night in Lapa.
- **Readability first:** traffic, rivals and hazards must stand out from the scenery at speed.
- **Camera:** low chase view fixed on the rider, far enough back to see the bikes around me.
- **Race display:** position, distance left, speed and held weapon. Nothing else.
- **Sound:** engine pitch, wind, tyre skids, horns passing by, impacts and crowd reactions, all original or generated. Music can wait.
- **Screens:** title, race select, race, results, settings. After a race, "Race again" is one tap.

---

## 12. Testing and tuning

**Tuning panel.** Include a hidden panel I can open on my phone, with sliders for the main values: steering, grip, top speed, wheelie climb height, PIT strength, hit strength, stability recovery, crash launch force, traffic density, rival aggression, catch-up strength and camera. Add a "copy settings" button so I can paste my values back to you.

**Automated checks, run without graphics from the stage where each feature exists:**
- AI-only races on every route: the winner finishes in 2 to 4 minutes, and nobody gets stuck or leaves the map.
- Pack: at least 5 of the 8 riders are within about 3 seconds of each other for most of each race.
- PIT: a light rear-wheel push makes a rival fall far more often than an equal push at the front or middle.
- Ramps: with a wheelie, car bonnets and boots work, while trucks, buses and walls crash. Without one, cars crash.
- Respawns always take 2 to 5 seconds and always place the rider somewhere safe.
- Rivals crash into traffic by themselves only occasionally.
- Balance always recovers fully when a rider is left alone.

Also take screenshots at phone landscape size and look at them before handing over. Tell me which things only I can judge by playing, such as feel, touch comfort and frame rate.

---

## 13. Build stages

**Stage 1: the ride (v0.1).** One bike on the real Copacabana road with simple block scenery. Steering, gas toggle, wheelie toggle, brake, ramps, a few parked vehicles including a truck, crashes, ragdoll, respawn and the tuning panel.
*Done when riding up and down the road alone is already fun.*

**Stage 2: the core fun (v0.2).** Moving traffic, three rivals, the catch-up system that keeps the pack together, PIT manoeuvres and the Hit button without weapons.
*Done when I want to replay it just to knock people over.*

**Stage 3: a full race (v0.3).** Seven rivals, start, finish, positions, results, and finished Copacabana art and sound.
*Done when it's a complete race I could show a friend.*

**Stage 4: chaos (v0.4).** Pedestrians, police, weapons, personalities and grudges.

**Stage 5: the city (v0.5).** The other five routes, added one or two at a time.

**Later, not now:** prize money, bike upgrades, career mode, desktop keyboard, multiplayer. Don't build these, but don't make them hard to add.

---

## 14. Start here

Don't write game code yet. First reply with:

1. A short summary of the game in your own words, so I can check that you understood it.
2. Confirmation that you read `map/README.md` and can load the data, with the length you measured for the Copacabana route.
3. Your plan for Stage 1, including how the bike, wheelie, crash physics and rider camera will work.
4. Any better ideas, risks or disagreements with this brief.
5. The assumptions you're making wherever the brief leaves something open.

Then wait for me to say "build it".
