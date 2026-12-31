# The `.treelive` file, versions 3 and 4

One tree and its show in one file: the photo, the mask, the circles and every setting that travels with the show. It is JSON in UTF-8. `Sources/project.js` reads and checks it; `tests/fixtures/projects/` holds a blank and a full example.

## Rules

- All fields are required, unless the text says otherwise. A file with a missing or wrong value is refused as a whole, and the message names the place, such as `mask.groups[3].p[2][0]`.
- Unknown fields are ignored and are not kept when the project is saved again.
- `version` goes up whenever a new file would be read wrongly, or refused, by an older Tree Live. That includes a new scene, background, program, order or motion. A file with a higher version than the program knows is refused with a message to update. A lower version is brought up to date when it is read: version 1 had no `items`, so every block takes the queue's length and the pair of its scene; version 2 had 11 backgrounds, so the other six come with the sliders they start with, and the order `all` of the background and of its `manual` becomes `set` with a `route` of those 11, which plays the same.
- Scenes, backgrounds and programs are numbers that count from 0 in the lists of `Sources/lists.js`. Those lists only grow at the end.
- The strobe has settings but no "on". No project can start it.
- Nothing in the file is a link. A project opens without a network.

## Top level

| Field | Value |
|---|---|
| `format` | always `"treelive"` |
| `version` | `3`, or `4` when `player` or `draft.player` holds bindings of the canopy show, see [Bindings](#bindings) |
| `id` | 8 to 64 letters, digits or dashes. Stays the same for the life of the project; the autosave is kept under it |
| `name` | 1 to 200 characters, not only spaces |
| `output` | `width` 1920 and `height` 1080, the only size so far |
| `photo` | the reference photo, or `null`. A JPEG of at most 1920 × 1080 and 9 MB (12,000,000 characters in base64), without the `data:` prefix. It is stretched over the whole output |
| `mask` | the mask in use |
| `draft` | the map being worked on that is not on the output yet, or `null`: its `mask`, in the same shape, and its `circles`, only `count`, `size` and `manual`. In a project of palms also its own `player`, see “The table of a draft” |
| `circles` | the circles around the tree |
| `show` | everything else |
| `player`, optional | what the outlines of `mask` are as palms, see below. A project with this field is a project of palms, in Tree Live and in Palm Live; one without it is a tree, whatever its name and its outlines. A Tree Live from before Palm Live opens the file without it, as a tree, and drops it when it saves |

## `mask`

Three zones, always in this order: 0 trunk, 1 branches, 2 cutouts (where the background is not drawn).

| Field | Value |
|---|---|
| `groups` | 0 to 150 contours. An empty list is a tree not drawn yet |
| `width` | three numbers, 0 to 10: how much each zone is widened. 1 leaves it as drawn; the panel offers 0.45 to 1.7 |
| `edge` | three numbers, 0 to 100: the soft edge of each zone in output pixels. The map uses at most 20 |
| `on` | three of `true` or `false`: which zones are drawn |
| `dx`, `dy` | shift of the whole mask in output pixels, −9000 to 9000 |
| `zoom` | 0.1 to 4 |
| `root` | `[x, y]` where the tree grows from, in mask coordinates, −9000 to 9000, or `null` for the base of the first trunk contour |

A contour:

| Field | Value |
|---|---|
| `n` | its name, up to 200 characters, may be empty |
| `g` | its zone, 0 to 2 |
| `poly` | `true` for a closed outline, `false` for a branch |
| `p` | for an outline, 3 to 799 points `[x, y]`. For a branch, 2 to 799 points `[x, y, radius]` from the thick end to the tip |
| `lock` | `true` on a contour that is locked in the editor; left out on all others, also for any other value. It changes nothing on the output, so the version stays: an older Tree Live opens the file without its locks |
| `cut` | `true` on every contour of zone 2. Written for programs that read mask files of 2.0; not needed when reading a project |

Both kinds are drawn as a smooth curve through their points (Catmull-Rom). Point coordinates run from −9000 to 9000, a radius from 0 to 9000. All lines of a mask together may be 500000 units long, counted from point to point, plus the radius times the width of its zone at every point of a branch; the built-in tree has about 40000. A longer mask is refused.

**Mask coordinates** are those of 2.0. They become output pixels, counted from the top left corner, like this:

```
X = (x − 1024) × zoom × 0.9375 + 960 + dx
Y = (y − 640)  × zoom × 0.9375 + 540 + dy
radius in pixels = radius × zoom × 0.9375 × width of the zone
```

## `circles`

| Field | Value |
|---|---|
| `count` | 0 to 6 |
| `size` | size of the circles placed automatically, 50 to 150 percent |
| `move` | how far they float, 0 to 100 |
| `shade` | dark disc under them, 0 to 100 |
| `manual` | six entries: `[x, y, half width, half height]` in output pixels, the centre from −9000 to 9000 and the halves from 30 to 500, or `null` for a circle placed automatically |

## `show`

`scene` is the scene on screen, 0 to 23.

`banks`, optional: up to 8 sets of scenes for the pads, each with `name` (1 to 200 characters) and `scenes`, a list of scenes 0 to 23, each once. A show without banks has no such field. They change nothing on the output, so the version stays: an older Tree Live opens the file without its banks, and drops them when it saves.

`sliders`: `tempo` 40–260 BPM, `speed` 0–200, `gain` 0–175, `hue` −180–180, `pulse` (strength of the sound reaction) 0–180, `sense` (input sensitivity) 10–300, `vignette` 0–100.

`tree`, the automation of the tree:

| Field | Value |
|---|---|
| `sound` | the tree answers sound |
| `bassImpulse` | a bass hit sends an impulse |
| `seq`, `mod` | the lanes "Change" and "Motion" are on |
| `profile` | the program, 0 to 17, or −1 for none |
| `dirty` | the program was edited |
| `route` | the queue: up to 64 scenes, may repeat or be empty |
| `items` | what the blocks of the queue have of their own, only for those that have something: `at` the place in `route` from 0, `span` its beats, `background` 0 to 16 and `shift` −180 to 180 for while the background follows the tree; `null` takes the queue's `span` or the pair of the scene |
| `order` | `all`, `set`, `bounce`, `random`, `contrast`, `hue`, `anchor` or `skip`. `all` leaves the queue unused |
| `span` | change every 8, 16, 32, 64, 128 or 256 beats |
| `motion` | `breath`, `tide`, `reverse`, `step`, `build`, `drift`, `pump`, `drop`, `gate`, `heart`, `bounce`, `ratchet`, `acid`, `glitch`, `spiral` or `triplet` |
| `period` | cycle of the motion: 4, 8, 16, 32, 64 or 128 beats |
| `punch` | impulse every 4, 8, 16, 32 or 64 beats, 0 for none |
| `depth` | 0 to 100 |
| `fade` | length of a scene change, 0 to 8 beats |
| `manual` | what "No program" goes back to: `route`, `items`, `order`, `span`, `motion`, `period`, `punch`, `depth`, `fade` |

`background` has `seq`, `mod`, `profile` (0 to 11, or −1), `dirty`, `route`, `items`, `order`, `motion`, `period` and `depth` with the same meaning, for backgrounds (its `items` have only `at` and `span`), and:

| Field | Value |
|---|---|
| `on` | the layer is on |
| `inside`, optional | `true`: the background is drawn on the wood instead of around it. Left out otherwise. The version stays: an older Tree Live opens the file with the background around the wood, and drops the field when it saves |
| `mode` | the background, 0 to 16 |
| `follow` | the colour follows the tree |
| `sound` | the background answers sound |
| `sets` | the sliders of all 17 backgrounds in order: `gain` 0–150, `speed` 0–300, `hue` −180–180, `scale` 40–250, `react` 0–200, `gap` 0–120, `rot` −180–180, `spin` −100–100, `fly` 0–200 |
| `memo` | the two lanes as "Auto" brings them back |
| `link` | `queue` for its own queue, `scene` to change with the tree by the pairs below |
| `span` | 16, 32, 64, 128 or 256 beats |
| `fade` | 0, 1, 2, 4 or 8 beats |
| `pairs` | the background for each of the 24 scenes |
| `shifts` | its colour shift in that pair, −180 to 180 degrees |
| `manual` | what "No program" goes back to: `route`, `items`, `order`, `link`, `span`, `motion`, `period`, `depth`, `fade` |

`accents`: `entry` (how a scene comes in) `fade`, `fill`, `grow` or `flash`; the strobe's `rate` `"0.5"`, `"1"`, `"2"`, `"4"`, `"8"` flashes a beat or `"bass"`, `duty` 5–90 percent of light, `dark` 0–100 between flashes, `color` `white`, `tint` or `scene`, and `layer`, what it hits: `t` tree, `o` circles, `b` background, or `to`, `tb`, `ob`, `tob`.

`parts`: `tree` and `circles`, each shown or not.

`stage`, optional: “Stage response”, how far the tree and the background answer the music together, above 0 and up to 100 percent. Missing: 0. An older Tree Live opens the file without it and drops it when it saves.

`creatures`, optional: the creature over the tree. A show whose creature is off and as the program starts it has no such field, and a file without it always opens with the creature off. The version stays: an older Tree Live opens the file without its creature, and drops it when it saves.

| Field | |
|---|---|
| `on` | shown or not |
| `kind` | `watcher`, `weaver`, `serpent`, `centipede`, `mantis`, `kraken`, `skull`, `scorpion`, `parasite`, `leviathan`, `wraith`, `swarm`, `santa`, `mermaid`, `leshiy`, `gecko`, `fox` (Flying Fox), `crab` (Coconut Crab) or `spirit` (Palm Spirit). Another name of 1 to 40 characters is taken for one of a newer version: the file opens, the creature is off, and a message says so |
| `mode` | `manual` or `auto` |
| `surface` | `stage`, over the whole picture, or `wood`, on the wood alone |
| `size` | 50 to 165 percent |
| `speed` | 25 to 200 percent |
| `gain` | brightness, 0 to 175 percent |
| `sound` | it answers sound |
| `color` | optional: `own`, `match`, turned to the colour of the tree scene, or `contrast`, turned to the opposite. Missing: `own` |
| `hue` | optional: turns its colours on from there, −180 to 180 degrees. Missing: 0 |
| `onBeat` | optional: its act is strongest on a beat. Missing: `false` |
| `hitsTree` | optional: its act sets off the impulse of the tree. Missing: `false` |
| `mood` | optional: how it goes about in Auto, `calm`, `prowl` or `hunt`. Missing: `calm` |
| `acts` | optional: when it acts by itself in Auto, `never`, every `8`, `16`, `32` or `64` beats, `scene` or `bass`. Missing: `never` |
| `response` | optional: “Physical response”, how far a kick moves its body and limbs, 0 to 150 percent. Missing: 0, so that an older file looks as it did; a new show starts with 100 |
| `auto` | optional: what Palm Live lets it do by itself while `mode` is `auto`; left out while everything in it is off. `acts`: `0`, `16`, `32` or `64`, its act every so many beats; `bass`: `true` or `false`, its act on a bass hit. Tree Live reads these two only when `acts` above is missing, and writes a changed `acts` into them as near as they can hold it; `cast`: `0`, `32`, `64` or `128`, another kind every so many beats; `order`: `set` (down the list of kinds) or `random`; `kinds`: the kinds that take part, each once, all of them when empty |

An older Tree Live opens a file with the optional fields without them, and drops them when it saves.

Where it stands, where it looks and what a hand is doing with it are never saved.

### `grove`

Optional: the palm show of Tree Live. `on` is `true` or `false`; `look` is `auto`, `sap`, `helix`, `canopy` or `rest`. Palms light in every project with a `player`, whatever `on` says or when the field is missing; Tree Live writes `true` there, for older versions. A project without a `player` has no such field. Palm Live does not use it and keeps it. An older version opens the file without it and drops it when it saves. The queues of `tree` hold no looks of the palms and are not played in a project of palms; that of `background` is.

### `canopy`

Optional: the canopy show, left out while it is as the program starts it. The version stays: an older one opens the file without it and drops it when it saves.

| Field | Value |
|---|---|
| `effect` | 0 to 23: Original, Acid Scales, Deep Tide, Cinders, Twin Snakes, Prism Fan, Eclipse, Spectrum, Shockwave, Voltage, Lotus, Crystal, Vortex, Op Spiral, Oil Slick, Third Eye, Acid Siphon, Ghost Wind, Five Minds, Folding Temple, Black Hole, DNA Revolution, Polyrhythm, Possession |
| `auto`, `set`, `bars`, `rate` | whether the effects take turns, from `story` (with the music), `rave` (over the stage), `roots` (along the leaves) or `both`, every 32, 64 or 128 beats, at 0.5, 1 or 1.5 times the speed |
| `mode` | how the crowns take turns: `chase`, `tide` or `steady` |
| `cast` | the creatures of the crowns: `all`, `trio` (not on small crowns) or `off` |
| `sway`, `drift`, `size`, `dark` | movement of the leaves 0 to 140, drift of the colours 0 to 100, size of the creatures 60 to 130, how much stays dark 0 to 100 |
| `steps` | optional: the sequence, 1 to 64 of `effect` (0 to 23), `look` (as in `grove`, for `effect` 0), `bars` (2, 4, 8, 16 or 32), `solo` (0, 1 or 2 from left to right, or `null`), `focus` (`true` or `false`) and `cast` (as above, or `null`: as it is). Left out while there are none |
| `queue` | optional: `true` when Auto plays the `steps`. `set` is `story` then, for a version that knows no steps: it opens the file without them |
| `tale` | optional, here and in a step: 24 to 33, a story that plays in place of `effect`, which is 0 then: Neural Network, Bioluminescence, Electric Tentacles, Liquid Mercury, Dimensional Shift, Chromatic Rain, The Hunt, Collective Consciousness, Sleeping Gods (not in a step), Alien Language. A version that knows no stories plays Original |
| `tales` | optional: `true` when Auto plays the stories. `set` is `story` then, for a version that knows none |

Not in the file, because they belong to the computer: the master brightness, the sound input, open panel sections, Syphon and the projector window.

## `player`

What the outlines of the mask are as palms. It names contours of the mask; whatever renames, copies, joins, splits or removes one there does the same here, in Tree Live and in Palm Live.

| Field | Value |
|---|---|
| `fit` | `trunk` 1 to 30, `leaf` 1 to 60: how far inside its outline the light stays; `fade` 1 to 20: the soft edge inside of that. Output pixels |
| `wind` | `calm`, `breeze` or `wind` |
| `intensity` | 0 to 100 |
| `palms` | 0 to 12 of `id`, `name`, `hub` (the middle of the crown as `[x, y]` in the coordinates of the mask, before its shift and zoom, or `null` for a palm without a crown of its own) and `role`: `left` and `right` are the two trunks in front, `reveal` the main crown, `echo` the one that answers it, `far` the others |
| `surfaces` | 0 to 150 of `id`, `contour` (the name of a contour of the mask), `kind` `trunk` or `leaf`, `palm` (an `id` of `palms`) and `on`. Only these get light. One whose contour is not in the mask, or is there twice, gets none |
| `guides` | 0 to 100 of `id`, `line` (the name of a branch of the mask, a rib) and `palm`. They steer the movement and give no light |

An `id` is unique in its list. An `id` of a palm that a binding still names is not given to another palm. That an alignment was approved is not in the file: it belongs to the computer and its projector.

A contour of the mask with `g` 0 is an outline of a trunk or a leaf: which of the two, `kind` says. `g` 1 is a rib, `g` 2 a cutout, which darkens every outline. An outline without a surface gets no light. A name that is missing or there twice is not repaired when the file is read: that surface or rib is left out, its light too, and Map lists it for somebody to settle. Nothing else lights up in its place.

### Bindings

Who lights, moves and sits on which part. All are optional, in both programs. A project with any of them, in `player` or in `draft.player`, is written as version 4: they are set by hand at the place, and an older version, which would drop them, refuses the file. Without them the file is version 3, also when `show.canopy` is there. “Compatible copy” writes a version 3 file without both.

`canopy` of a palm, all of it or nothing:

| Field | Value |
|---|---|
| `zone` | 0, 1 or 2 from left to right, or `null`: from its place on the picture |
| `follow` | the `id` of the palm whose light it takes, or `null`. One that follows another palm itself cannot be followed |
| `centre` | the `id` of the palm whose middle its effects use, or `null` for that of its light |
| `rig` | the creature on its crown: `none`, `watcher` or `spirit` |
| `offset`, `scale` | of that creature: `[x, y]` from `hub` in the coordinates of the mask, and 25 to 200 % |
| `small` | `true` for a small crown, which answers the others |
| `phase`, `delay`, `gain` | 0 to 1, 0 to 8 beats, 0 to 200 % |

On a surface: `light` and `creature`, the `id` of another palm than its own, and `ribs`: `own` when its light follows only ribs of its own palm. Where two surfaces overlap, the later one in the list is in front.

An `id` that is not in `palms` does not make the file damaged. The part then has the light of its own palm, or the palm has no creature, and a message says so. Nothing else takes its place.

### The table of a draft

`mask` belongs with `player`, and `draft.mask` with `draft.player`. They are never mixed:

- `draft.player` has the shape of `player`. It is there whenever a project of palms has a draft. It is `null` when the project is one of palms and its draft is a tree again. A tree whose draft has a `player` is one that somebody is trying as palms.
- A draft without the field, in a project with a `player`, was written by a version that knows no palms. Its outlines may have changed under the same names. Tree Live then takes the table of the project for it, but a surface stays on only when its contour is the same in both masks; the others are off in the draft, and a message names them. The map on the output is not touched.
- `intensity` is part of the show and not of the map: it changes at once, and both tables get the same one when the project is saved. `wind` and `fit` change the map, so they wait in the draft like an outline.

An older version ignores `draft.player` and reads `mask` and `player` as before, so it shows the right map. That is why the version stays 3.

What each program does with a file of the other: Palm Live edits `mask` and `player` and gives `draft`, with its table, back as it came. Tree Live keeps every field of `player`. The approval of a projector in Palm Live is for one mask and one table, so it asks again after a change was applied in Tree Live.

## Files of 2.0 and older

Both kinds are read into a project that exists already. They are never written into a `.treelive` file as they are.

**Mask** (`Tree-Map.json`, `"version": 1` without `format`). The trunk, branches, cutouts and alignment come in unchanged. Its fourth zone, the periphery, lit nothing and is left out. A contour of zone 2 without `cut` is an old crown: the first two circles take its place and size. The root is `null`, unless the file was saved by 2.1 with one.

**Settings** (`Tree-Automation.json`, `"version": "TreeLive-2"`). The show and the circles come in. A file with 11 backgrounds or fewer is brought up to date as version 2 is. `route` and the lanes of files from before the two lanes are translated as the panel does. A missing or damaged block for the background, accents, circles, parts or the creature leaves that part of the project as it was, and so does a missing vignette; one outside its range is brought to the nearest limit. An unknown program counts as none, and damaged "No program" settings become the default ones. If anything else is wrong, the whole file is refused.

## Example

A project with a trunk and one branch, not much else changed:

```json
{
 "format": "treelive",
 "version": 3,
 "id": "0123456789abcdef0123456789abcdef",
 "name": "Oak",
 "output": { "width": 1920, "height": 1080 },
 "photo": null,
 "mask": {
  "groups": [
   {
    "n": "Trunk",
    "g": 0,
    "poly": true,
    "p": [
     [976, 1130],
     [1072, 1130],
     [1051, 917],
     [997, 917]
    ]
   },
   {
    "n": "Left",
    "g": 1,
    "poly": false,
    "p": [
     [1013, 949, 21],
     [949, 885, 16],
     [843, 811, 5]
    ]
   }
  ],
  "width": [1, 1, 1],
  "edge": [2, 1, 10],
  "on": [true, true, true],
  "dx": 0,
  "dy": 0,
  "zoom": 1,
  "root": [1024, 1130]
 },
 "draft": null,
 "circles": {
  "count": 5,
  "size": 100,
  "move": 40,
  "shade": 0,
  "manual": [null, null, null, null, null, null]
 },
 "show": {
  "scene": 0,
  "sliders": { "tempo": 150, "speed": 100, "gain": 175, "hue": 0, "pulse": 72, "sense": 120, "vignette": 40 },
  "tree": {
   "sound": true,
   "bassImpulse": false,
   "seq": false,
   "mod": false,
   "profile": -1,
   "dirty": false,
   "route": [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23],
   "items": [],
   "order": "all",
   "span": 64,
   "motion": "breath",
   "period": 32,
   "punch": 0,
   "depth": 70,
   "fade": 2,
   "manual": {
    "route": [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23],
    "items": [],
    "order": "all",
    "span": 64,
    "motion": "breath",
    "period": 32,
    "punch": 0,
    "depth": 70,
    "fade": 2
   }
  },
  "background": {
   "on": false,
   "mode": 0,
   "follow": false,
   "sound": true,
   "sets": [
    { "gain": 40, "speed": 100, "hue": 0, "scale": 100, "react": 70, "gap": 36, "rot": 0, "spin": 0, "fly": 100 },
    { "gain": 45, "speed": 100, "hue": 0, "scale": 100, "react": 80, "gap": 36, "rot": 0, "spin": 0, "fly": 100 },
    { "gain": 45, "speed": 100, "hue": 0, "scale": 100, "react": 80, "gap": 36, "rot": 0, "spin": 0, "fly": 100 },
    { "gain": 45, "speed": 100, "hue": 0, "scale": 100, "react": 80, "gap": 30, "rot": 0, "spin": 0, "fly": 60 },
    { "gain": 45, "speed": 100, "hue": 0, "scale": 100, "react": 70, "gap": 30, "rot": 0, "spin": 0, "fly": 50 },
    { "gain": 45, "speed": 100, "hue": 0, "scale": 100, "react": 90, "gap": 30, "rot": 0, "spin": 0, "fly": 50 },
    { "gain": 50, "speed": 100, "hue": 0, "scale": 100, "react": 70, "gap": 30, "rot": 0, "spin": 0, "fly": 60 },
    { "gain": 60, "speed": 100, "hue": 0, "scale": 100, "react": 70, "gap": 24, "rot": 0, "spin": 0, "fly": 100 },
    { "gain": 40, "speed": 100, "hue": 0, "scale": 100, "react": 60, "gap": 36, "rot": 0, "spin": 0, "fly": 50 },
    { "gain": 35, "speed": 100, "hue": 0, "scale": 100, "react": 70, "gap": 40, "rot": 0, "spin": 0, "fly": 70 },
    { "gain": 100, "speed": 100, "hue": 0, "scale": 100, "react": 60, "gap": 0, "rot": 0, "spin": 0, "fly": 0 },
    { "gain": 38, "speed": 72, "hue": 0, "scale": 100, "react": 50, "gap": 32, "rot": 0, "spin": 0, "fly": 90 },
    { "gain": 38, "speed": 72, "hue": 0, "scale": 100, "react": 50, "gap": 32, "rot": 0, "spin": 0, "fly": 90 },
    { "gain": 38, "speed": 72, "hue": 0, "scale": 100, "react": 50, "gap": 32, "rot": 0, "spin": 0, "fly": 90 },
    { "gain": 38, "speed": 72, "hue": 0, "scale": 100, "react": 50, "gap": 32, "rot": 0, "spin": 0, "fly": 90 },
    { "gain": 24, "speed": 48, "hue": 0, "scale": 100, "react": 35, "gap": 36, "rot": 0, "spin": 0, "fly": 65 },
    { "gain": 24, "speed": 48, "hue": 0, "scale": 100, "react": 35, "gap": 36, "rot": 0, "spin": 0, "fly": 65 }
   ],
   "seq": false,
   "mod": false,
   "profile": -1,
   "dirty": false,
   "memo": [true, true],
   "route": [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
   "items": [],
   "order": "all",
   "link": "queue",
   "span": 32,
   "motion": "breath",
   "period": 32,
   "depth": 60,
   "fade": 2,
   "pairs": [4, 2, 8, 0, 3, 1, 7, 5, 9, 8, 5, 6, 4, 3, 0, 9, 1, 3, 6, 8, 2, 9, 7, 10],
   "shifts": [0, 0, -60, 60, 30, -40, 90, -80, -60, 30, 0, 30, -50, -60, -40, 30, 90, 0, 40, 0, -40, 60, -30, 100],
   "manual": {
    "route": [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    "items": [],
    "order": "all",
    "link": "queue",
    "span": 32,
    "motion": "breath",
    "period": 32,
    "depth": 60,
    "fade": 2
   }
  },
  "accents": { "entry": "fade", "rate": "2", "duty": 25, "dark": 100, "color": "white", "layer": "to" },
  "parts": { "tree": true, "circles": true }
 }
}
```
