# Map data: southeast Rio de Janeiro

Downloaded once on 25 December 2026 and already processed. Don't download it again.

## Credits (show these in the game)

- © OpenStreetMap contributors (ODbL)
- Elevation: Terrain Tiles from AWS Open Data. SRTM data courtesy of the U.S. Geological Survey.

## Coordinates

Local flat metres. `x` points east, `y` points north, elevation is metres above sea level. In Three.js (y up), a natural mapping is `(x, elevation, -y)`.

- Origin: lat -22.955, lon -43.215
- `x = (lon - origin.lon) * 102556.506`
- `y = (lat - origin.lat) * 110743.437`
- Everything needed to convert is in `meta.json`.

## Files

| File | Contents |
|---|---|
| `meta.json` | Origin, scale, bounding box and elevation grid layout |
| `elevation.bin` | 667 x 610 grid, 20 m spacing, int16 little-endian, **decimetres**. South row first, west to east. First sample at x = -6666.2, y = -6090.9. Sea and negative values are 0 |
| `roads.json` | All main and local streets: `name`, `highway`, `oneway`, `lanes`, `surface`, `bridge`, `tunnel`, `pts` as [x, y] |
| `buildings.json` | Footprints within about 150 m of the main route streets, with `type`, and `height` or `levels` where OSM has them |
| `nature.json` | `areas` (closed shapes), `lines` (coastline, rail, and pieces of large water bodies grouped by `relation` and `role`), `points` (tourism), `road_points` (crossings, signals and so on) |
| `routes/*.json` | The six race routes, described below |
| `preview.png` | North-up picture of the routes: circle = start, square = finish |
| `raw/` | The original downloads, only if you need a tag that was left out |

## Routes

| File | Race | Length | Elevation | Type | At 115 km/h average |
|---|---|---|---|---|---|
| `routes/1_copacabana.json` | Copacabana | 4.1 km | 7 to 13 m | point to point | 2.1 min |
| `routes/2_ipanema_sao_conrado.json` | Ipanema to São Conrado | 6.2 km | 9 to 55 m | point to point | 3.2 min |
| `routes/3_lagoa.json` | Lagoa loop | 7.6 km | 5 to 26 m | loop | 4.0 min |
| `routes/4_flamengo_urca.json` | Flamengo to Urca | 6.1 km | 1 to 12 m | point to point | 3.2 min |
| `routes/5_santa_teresa_lapa.json` | Santa Teresa to Lapa | 3.7 km | 7 to 183 m | point to point | 1.9 min |
| `routes/6_tijuca_descent.json` | Tijuca forest descent | 5.0 km | 14 to 424 m | point to point | 2.6 min |

Each route has:

- `points`: [x, y, elevation, distance from start], one every 5 m, in riding order. This is the **centreline of one carriageway**, not the full road width.
- `streets`: street name from each distance onwards.
- `features`: stretches with `lanes`, `surface`, `oneway`, `tunnel` or `bridge` tags.
- `against_osm_oneway_m`: stretches that run against the real one-way direction. Decide how traffic behaves there.

## Limits to know about

- **Route elevation is smoothed and grade-limited.** The source measures rooftops and treetops in places, and is coarse on cliffs. Use each route's own elevation for the road, and shape the nearby terrain to meet it. `elevation.bin` is unsmoothed, so it won't match the road exactly.
- Elevation in tunnels and on bridges is interpolated between the two ends.
- Niemeyer (race 2) is the one most affected: the real road hugs a cliff, so build the drop to the sea by hand.
- Cobblestones and tram rails in Santa Teresa are only partly tagged. Add them by hand where they belong.
- Buildings are sparse on the Tijuca descent because it runs through forest. That is expected.
- The lagoon and other large water bodies arrive as separate line pieces in `nature.json`. Join them by `relation` to fill the water.
- Landmarks and mountain silhouettes are not modelled. Build them by hand.
- Routes were checked against the map picture, not ridden.
