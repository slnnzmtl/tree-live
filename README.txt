TRIPFOUNDATION   /   TREE LIVE   2.1.1
RAPTOM · 24 scenes · 1920 × 1080

PROJECTS
A project is one tree with everything that belongs to it: its photo, mask, circles, scenes, queues, sliders and tempo. The project that is open is named at the top left; click the name to change it.
“Project” at the top holds “New”, “Open” and “Save As”; “Save” is beside it.
“New” starts from a blank canvas, from a photo, or from the Tripfoundation sample. Take the photo from the place of the projector. It is fitted into 1920 × 1080; black bars fill the rest.
“Save” writes the whole project, photo included, into one .treelive file. That file is all another Mac needs. In the Mac app and in Chrome “Save” writes into the same file again and “Save As” asks for a new one; other browsers make a new download each time. The Mac app remembers the file of every project. If the file was moved, deleted or changed by something else, it asks for a place instead of writing over it.
“Open” takes a .treelive file and lists the projects kept on this Mac. A new or opened project goes to the output at once, so switch between shows, or turn Blackout on first. The strobe is always off after opening.
Every edit is kept on this Mac by itself and comes back at the next start. “Autosaved” means the latest edits are not in a file yet; “Saved” means the file has everything. “Not saved” is a fault: point at it to read why. If you open a file while this Mac has newer edits of the same project, those edits stay as a project of their own, with “earlier” in its name.
“Remove” in the list deletes the copy on this Mac, never your file. It takes a second click on “Really remove?” (a double-click does not count); moving the pointer away takes the first one back.
Mask and settings files (.json) of earlier versions open too. They go into the open project. At the first start, this version puts the mask and settings of 2.0 into the project “Tripfoundation”. What 2.0 saved is left as it was.
Tripfoundation.treelive, next to the app, is the sample as a file.

MASK
The mask is aligned to the 1920 × 1080 projector grid with IMG_0468 and checked against IMG_0469–0473. Step 3 of the Map tab has three groups: “Trunk”, “Branches” and “Cutout” (zones where the background is not drawn). The mask no longer has crowns or a periphery: the first time this version starts, their contours are removed and the crowns become circles. The white mask on the output shows the trunk, the branches and the circles, not the cutouts. To fine-tune the trunk, turn off “Branches” for a while.
If this Mac has a mask from before 2.0, step 5 shows a button in the sample project that brings it back. “Reset mask” restores the sample’s own contours; in any other project the button is “Clear mask” and removes all contours. Undo takes both back. Old JSON files still load, without the periphery.

AUTOMATION
Each layer has its own auto with two lanes, and each lane turns on separately. “Change” changes the scene every 8–256 beats. “Motion” smoothly changes speed, brightness and hue within a scene. In a new project both lanes of both layers are off. An open project comes back the way you left it, lanes included, so after a restart the scenes may go on changing by themselves.
“Change” and “Motion” on the “Tree” deck turn one lane on or off and say what it does, for example “64 beats · Queue”. The “A” button beside them and the A key turn both off at once; press again to bring back the ones that were on. “Queue ↗” above the scenes opens the layer in the Sequence tab.
“Manual / Motion / Auto” in the time strip sets both layers at once. “Manual”: nothing changes or moves by itself. “Motion”: motion runs and you change the scenes. “Auto”: both run. When the lanes are set in another way, the word beside the switch is CUSTOM and none of the three is lit. The switch does not turn the background layer on or off, and a background layer that is off does not count for CUSTOM.
“After a click” above the scenes says what the count does when you choose a scene or a background by hand, with a pad or a key. “Start again”: the scene you chose plays its full length. “Keep the count”: the next change comes when it was due. The setting is for both layers and is remembered on this computer, not in the project. The Performance and Preview layouts do not show it, but it works there too.
A program is a ready-made set for both lanes (the tree has eighteen): the scene queue, order, interval, motion shape and depth, transition length and impulse. Programs are chosen in Sequence. An applied program turns on both lanes. A program does not touch the audio reaction.
“No program” is the first button in the list of programs. It does not turn auto off: the queue and settings you had set by hand before the program come back. Choosing an edited program again brings it back as it was. By default, without a program, all 24 scenes play in order, every 64 beats. If you change something inside a program, “edited” appears beside its name (not for the impulse and the transition length); those edits do not get into your own settings.
“Change”: “Every, beats” is the length of a scene. The orders: “Queue” follows your queue, “In order” goes through all scenes, “Back and forth” and “Shuffle” use the queue. Four more orders also use the queue: “Contrast” takes the scene whose colour is farthest from the current one, without repeats within a round; “Colour wheel” takes the neighbour in hue; “Anchor” returns to the first scene of the queue after every scene; “Every other” goes through the odd places of the queue first, then the even ones. The queue itself is made in Sequence, see SEQUENCE.
“Motion” has sixteen shapes. The smooth ones are Breath, Tide, Reverse, Sequencer, Build and Drift. The sharp ones are Pump (ducks on every quarter of the cycle, like a sidechain), Drop (a hit on the first beat, then a fade), Gate (on and off four times a cycle), Heart (a double beat and a pause), Bounce (fading arcs), Ratchet (repeats double towards the end of the cycle), Acid (16 steps with accents and slides), Glitch (16 random levels, new ones every cycle), Spiral (a wave that speeds up and grows) and Triplet (three arcs a cycle). Gate flashes clearly at high depth and a short cycle: warn the audience, as you do for the strobe. “Cycle” sets the period, “Depth” the strength. While motion is on, the sliders for brightness, speed and hue show an “auto” mark, dots for the range the shape and the depth really give, and a white dot for the value now.
The “Tree” deck and the time strip show the next scene and how many beats are left until the change. “Beat 1” starts the phrase and the cycle again.
Deep Roots → Serpent → Bass Host → Pressure → Peak Time → Afterhours suit a gradual build and a way down from the peak. Rewind turns the animation backwards at enough depth. Acid Grid gives stepped accents. Black Ritual slowly changes colour and speed.
The “Audio” and “Light” motions and the camera are gone: sound is controlled separately, see SOUND. Old settings files that use them load with the “Breath” motion.

SEQUENCE
The Sequence tab edits what changes by itself: the queue, order, length and program of the tree or of the background, and the scene → background pairs. It works on a copy. The scene on the output, the phrase and the countdown stay as they are while you edit, undo or discard.
Click scenes below in the order you want; click one again to take it out. While the background is on “By hand”, a click brings back the queue it had, with that background in it. When no queue was in use, the first click starts a new one. Drag in the queue to reorder, or select one and use “Earlier”, “Later”, “Remove”, Shift+← → and Delete. Cmd+Z undoes, Shift+Cmd+Z redoes. The number keys launch nothing here; Space, T, D, S, F and B work as in Live.
“Apply at next change” brings the new queue in when the scene changes next. A line under the header, in Live too, counts the beats and can cancel it. Edits made after that stay in the draft. Choosing a scene by hand does not call it off: only “Cancel the change” does. For the background the next change is its own, or the scene's while it follows the tree.
“Apply now” brings the queue in at once. If the scene that is playing is in the new queue, it stays and its count runs on; otherwise the first scene of the queue starts. It also turns the “Change” lane on, but not the background layer.
A dot on the tab means that a draft is waiting. Drafts of queues are not saved: opening another project or settings file, or closing Tree Live, drops them.

CONSOLE
Under the header, in Live and in Sequence, is the time strip: BPM, − and +, “Tap”, “Beat 1”, the phrase, the sound input switch with its levels, and pause. The phrase is a ruler that fills beat by beat. The line above its end names the next scene and the beats and seconds to it.
On the left, from the top: the output picture with a deck for the tree and a deck for the background beside it; the 24 scenes; the 11 backgrounds.
A deck shows what plays now, what comes next and when, and a line that fills until the change. Below are its two lanes, “Change” and “Motion”, and at the top its switches. The thin line under the tree's “Motion” is the position in the motion cycle. When a layer is off, its deck says what it comes back with.
Each pad has a small still of its scene or background on your tree, and its key. The stills are made again when the map or the circles on the output change; before its first still a pad shows its colour. The stills of backgrounds use the original values of each background, not your sliders. “NOW” marks what plays, “NEXT” what comes by itself. “Queue view” above the scenes shows the places in the queues instead of the keys and dims what is not in them. It is off after every start.
In a corner of the output picture is the next look: a still of the scene that comes next over the background that will play with it, their names, and the beats to the change. It is made with your sliders and the colour shift of the pair, but without Motion and sound. When the background runs on its own count or changes by hand, it is the one that plays now. When no scene comes by itself, the line says why. N or − folds the look to one line, ↻ moves it to the next corner; both are remembered on this computer. In a narrow window, where the output picture is small, only the names are shown. It is only on the console, never on the output.
Live has three layouts. Choose one on the output picture, or go to the next with L. “Standard” shows everything. “Performance” has a larger picture with a large “Impulse” beside it, the backgrounds in the right column, and the tabs of Details closed: a click on one opens it over the column, Esc closes it. “Preview” leaves the picture, the next look, “Impulse”, the strobes and one line for each layer; all keys still work. The layout is remembered on this computer, and each one remembers for itself whether the next look is folded. In the Mac app Esc does not take the window out of full screen: move the pointer to the top of the screen and use the green button. A window up to 1180 px wide always has “Standard”. From 1280 × 720 on, Live fits the window without scrolling; in a window lower than 760 px the motion shapes are a menu and the hints are left out.
On the right, from the top: “Impulse” and the two strobe buttons; “Quick Mix” with the brightness of the tree and of the background, speed and hue of the tree, length of the scene transition, and how strongly the tree reacts to sound. Everything else is in the tabs of “Details” below. In a narrow window the time strip, the impulse, the strobe and the decks come first.
A half typed BPM does not reach the show. Leave the field with a number outside 40–260, and the tempo that plays comes back.
“Details” has five tabs: “Tree”, “Background”, “Accents”, “Sound”, “Output”. They stay in one place, and a long tab scrolls inside. A green dot on a tab is lit when something in it is working; hold the pointer over the tab to read what matters most: brightness and auto program, current background, strobe, sound input. The console remembers which tab is open.
Clicking a scene while “Background” is open brings up “Tree”, and the other way round. The other three tabs stay.
The tab of a layer has, from the top: its other sliders and the transition, “Audio reactive”, and its “Motion”. Green means “working”; a white button means “this option is chosen”.
A slider is a bar with its name and value inside. Press or drag anywhere on it: the value goes to the pointer. The line is your value. While Motion runs, the dots show how far it moves the value and the white dot where it is now. Neither includes what sound adds. Where Motion goes beyond the end of a bar, the dots stop there; hue goes on from the other end.
“Keys ?” in the header and the ? key open the list of keys.
Double-click a slider to reset it. Messages appear at the bottom left and fade after a few seconds.
“Edge vignette” in “Output” softly darkens the whole projection towards the edges of the frame, so that the rectangle does not show. It does not darken the circles. 0% turns it off. There is no vignette on the white mask and the outline. The value is part of the project and of the settings file.
“Settings file” in the same tab saves and loads JSON: scenes, queues, the auto of both layers, sliders, accents, circles, tempo. The mask is not in it; a project file holds both. The strobe is always off after loading; the sound input stays as it was.
In a 1360 × 855 window the left side fits without scrolling; a long tab on the right scrolls by itself.

SOUND
The audio reaction does not depend on auto or programs. The tree and the background each have an “Audio reactive” switch in their tab. The strength is “Tree to sound” in Quick Mix and “Strength” in the “Background” tab. Bass pushes speed and brightness, mids shift the hue. Each background has its own “Strength”.
Without a sound input a layer still pulses on the beat; the console says so and offers “Turn on input” or “Demo”. Turning the switch off removes both the sound and the pulse.
Turn on the input with the “Sound” switch in the time strip or “Listen” in the “Sound” tab. “Demo” imitates the three bands without sound. “Sensitivity” raises the levels of a quiet input.
“What listens to sound” in the “Sound” tab shows four listeners: tree, background, impulse on bass and strobe on bass. Click a row to open its settings. Orange means that the listener is on but there is no input.
The “Sound” switch in the time strip has an orange outline when impulse on bass or strobe on bass is on and the input is off.

SCENES 13–24
Serpent, Chameleon, Jaguar, Peacock, Mycelium, Frost, Fireflies, Medusa, Neon, Grid, Bark and Lightning. Click a pad to choose one; they work in the auto queue like the first twelve. They have no direct keys.
Lightning: the bolt strikes the end of one of the upper branches and runs down it to the root. For the first 0.3 s a dim leader with a bright head creeps in steps; then a flash lights the whole channel, with the other branches as side strokes, followed by up to three weaker strikes along the same channel. The tree is dark between strikes, and the pauses are uneven.

HOW A SCENE ENTERS
“Scenes enter” in the “Tree” tab sets how a new scene appears over the old one. “Fade” is a plain crossfade. “Fill”: the scene fills the tree from the ground to the tips. “Grow”: light runs along the branches from the base of the trunk, then the circles open. “Flash”: the tree flashes white and cools down to the colours of the scene.
“Transition” in Quick Mix sets how long the entrance takes. At zero the scene changes at once and no entrance is seen. The choice is part of the project and of the settings file.

CIRCLES IN THE FREE SPACES
Up to six circles can stand around the tree. They show a round picture of the current scene: eyes, rings, snowflakes, honeycombs. All circles are alike: plain circles and ovals.
The two former “crowns” are now ordinary circles too. The first time this version starts, their contours in the mask become the first two circles, in the same place and of the same size, and leave the mask; they no longer have a free shape. Old settings files with four circles still load: the first two circles stay as they are on the screen.
Arrange them on the “Map” tab, step 4 “Circles” (the “Arrange” button in the “Output” tab leads there too). This step shows the draft as the show would light it, in place of the mask canvas. “+ Add circle” puts a new circle in the largest free space. “Remove” takes away the circle you clicked, or the last one if none is selected; the others stay where they are. A selected circle also has “Remove” in the bar at the bottom of the picture.
Drag a circle to move it, scroll to resize it. A click opens “Width” and “Height” at the bottom of the picture, which stretch it into an oval. “Round” makes the width equal to the height. A circle you moved or resized stays as it is and has a green outline; “Arrange again” returns all circles to the automatic arrangement, and “Auto size” affects only those.
“Shadow under circles” is a dark disc in the background under a circle. 0 (the default): no disc, the background shows wherever the circle is not lit. 100: the background is hidden under the whole circle and around it, for the width set by “Gap around the tree” in the “Background” tab; the disc is always as big as the circle.
“Float” makes all circles drift gently around their place. The scene speed sets the pace, and bass pushes it. 0: the circles stand still. They do not float while the output shows the draft, its outline or the white mask.
The circles are visible on the white mask and the outline, so you can aim them on site. Their positions are part of the project and of the settings file.

CUTOUT
“+ Cutout” in step 3 of the Map tab adds a closed contour inside which the background is not drawn, for example over leaves, so that the background does not light the crown. The tree and the circles stay inside it. Edit it like any other contour: drag points, double-click to add one, “Edge softness” blurs the edge. There can be several. The “Cutout” tick in “Projection zones” turns them all on or off. “Remove point” on a contour with three points removes the whole contour. Cutouts are saved with the mask; a strobe flash of the background does not enter them either.

TREE, CIRCLES AND BACKGROUND SEPARATELY
The three parts of the picture turn on independently. “On Q” on the “Tree” deck turns the trunk and branches off and on; “Circles” beside it, all the circles; “On G” on the “Background” deck, the background. So you can keep the background alone, the circles alone, or any pair. A tree that is off stays a dark silhouette: the background does not fall on the trunk and branches. Scenes and auto keep running, and the tree pads dim. The state is remembered and is part of the settings file.

STROBE
Beside “Impulse” are two strobe buttons. “Strobe, toggle” and the S key turn it on and off. “Strobe, hold” and the F key keep it on while held. While the strobe stays on, the header says “Strobe on” in every tab; a click there turns it off. Its settings and another switch are in the “Accents” tab:
“Flashes per beat”: ½, 1, 2, 4 or 8. “Bass” gives one flash on every bass hit that stands out; it needs the input or Demo.
“Flash length”: how much of the period the flash is lit. “Darkness between”: how far the picture goes dark between flashes; 100% is full darkness, at 0% the picture does not go dark.
“Flash colour”: “White”, “Tint” (the colour of the scene) or “Picture”, where the scene itself flashes without a fill.
“What flashes”: three independent switches, “Tree” (trunk and branches), “Circles” and “Background”. Turn on any set, for example the circles alone; at least one always stays on. The background flashes only while it is on. In old files “Tree” meant the tree together with the circles, and they load that way.
The strobe is always off after the start and after a settings file is loaded. Fast flashes are dangerous for people with photosensitive epilepsy: warn the audience.

BACKGROUND
The background is a separate layer around the tree. The background pads below the scenes choose a background with one click and turn the layer on. The “On G” switch on the “Background” deck and the G key turn the layer on and off with a soft transition. Shift+1…Shift+0 choose a background directly, and [ and ] go back and forward. There are eleven presets. Seven in a grid style: Grid, Tunnel, Terrain, Hive, Lasers, Matrix, Dots. Four more: Warp, Aurora, Rays, Storm. Hive and Matrix switch their cells on the beat.
Backgrounds change softly: the new one fades in over the old one for the “Length, beats” set in the “Background” tab. 0 changes at once.
The background has its own settings, which do not depend on the scene sliders: brightness, speed, hue, scale, gap, angle, spin and the strength of the audio reaction. They are in the “Background” tab on the right. “Angle” sets a fixed angle. “Spin” turns the background slowly; the sign sets the direction, and 0% stops it and sets it straight. “Flight to the viewer” sets movement in depth: Grid, Tunnel, Terrain and Warp fly faster or slower; in the flat patterns (Hive, Lasers, Matrix, Dots, Aurora) a far layer opens from the centre and comes closer; in Rays light streams from the centre outward. 0 stops the flight; it has no effect on Storm. “Gap around the tree” leaves a dark margin between the tree and the background so that the outline reads. Each preset remembers its own values. “↺ Reset” returns the chosen background to its original values.
“Colour from the tree scene” paints the background in the colour of the current scene and changes it together with the transition. Without it each preset has its own colour.
The background is centred in the frame. It is drawn only outside the trunk and branches and outside the cutouts. Blackout darkens the background too. The white mask and the outline do not show it.
The Storm background is lightning that strikes from above at the branch tips and at the top of the first two circles. First a dim leader with side branches creeps down, then a bright discharge runs along the channel. The tree is lit from the point of the strike. The strike points come from the mask and move with it. “Scale”, “Angle” and “Spin” have no effect on Storm; its gap is 0 by default, or the lightning would not reach the branch. Storm has no Shift+digit key: click it or use ].
The settings of the background and its auto are part of the project and of the settings file. Old files and saves without background auto load as before.

BACKGROUND AUTOMATION
The auto of the background works like the auto of the tree and does not depend on it: the “Auto · ⇧A” switch above the backgrounds (Shift+A), two lanes, and programs in Sequence.
Twelve programs: Grid Run, Deep Space, Hive Pulse, Tide, Riot, Shadow, Laser Rain, Acid Wash, Warp Drive, Storm Front, Strobe Hex, Antidote. An applied program turns on both lanes and sets the change, motion, transition and queue. “No program” brings back your own settings; by default that is all 11 backgrounds in order, every 32 beats.
“Change” can follow the tree or its own count. “With the tree”: the background changes together with the tree scene, by the “Scene → background pairs” table. The pairs are chosen against the colour of the scene: the background is roughly on the other side of the colour wheel. Each pair has a shift of the background colour from −180° to 180°: it is added to the “Hue” slider of the background while the pair is on the screen, and arrives over the transition. You can edit the background and the shift of each pair; “Reset pairs” brings back the table Tree Live comes with. A save with the earlier table left untouched gets the new one on loading; a table changed by hand stays as it was, with a shift of 0. “Own count”: the background changes every 16–256 beats regardless of the tree; the order and queue work as they do for the tree. “By hand”: it changes only when you choose one.
“Motion” changes the brightness, speed and hue of the background with the same sixteen shapes. “Cycle” sets the period, “Depth” the strength. Motion changes the speed of the background half as much as that of the tree, smoothly, and never lets it run backwards, so that the flight does not jerk.
The next background in auto is outlined among the pads and named on the “Background” deck. Choosing a background by hand starts its count again, or keeps it, see “After a click”. If auto is on but the background layer is off, Sequence says so under “Playing now”.
Old saves still load: “Manual” becomes a change lane that is off, and the “Audio” motion becomes “Breath”.

TWO WAYS TO RUN THE SHOW

1. With Arena on this Mac
Open TreeLive.app. Press Syphon and wait until the output tag in the header says “Syphon”. In Arena open Sources, find Tree Live under Syphon and drag it into an empty cell of the Scenes layer. Start that cell. Leave the Tree Live console open and change scenes in it. All 24 scenes go into one source. If the Arena output already has an old mask, check that it does not cut off the new outline.
The Tree Live window can be minimised or covered by another window: the Syphon output keeps the same frame rate. The output picture in the app’s console updates half as often, to leave the graphics card to the output. The app keeps the Mac’s screen from sleeping.
The app is built for Apple Silicon, macOS 13+. It is signed locally, without Apple notarization. Syphon uses the library from an installed rekordbox 7. rekordbox itself can stay closed. The library is not in the archive. If macOS does not open the app from the archive, use the HTML version or build the app from source.

The output tag in the header shows three things. Where the picture goes: “Preview only”, “Syphon”, “Projector” or “Disconnected”. What is in it: “Program”, “Draft”, “Outline”, “White mask” or “Blackout”. Whether it moves on: “Running”, “Paused”, “Next in 12 beats”, “Changes wait” when there is nothing in the queue to change to, or “Scenes wait” while the output shows the draft, its outline or the white mask. When a projector window was closed or Syphon stopped by itself, the tag turns red and the output button says “Reconnect”.
“Blackout · B” stays in the header in every tab. It also puts the output back on “Program” and turns the strobe off, so “Restore” brings back the scene and nothing else. The time of the show runs on meanwhile. In Live the console shows in place of the output a small picture of what “Restore” brings back; the output itself stays black. Blackout stays on when the page is loaded again or the app starts anew, until you press “Restore”. While a dialog of the Mac app is open, use “Blackout On or Off” in the Output menu, or Cmd+B, which works everywhere.

2. Direct output
Open Tree-Live.html in Chrome on a Mac with WebGL 2. Press “Projector ↗”. Move the new window to a free second screen and double-click it. The keys work in both windows, for the tab that is open in the console. The HTML version has no Syphon output. Do not use one screen for it and for a full-screen Arena output at the same time.

ALIGNMENT
Two maps: the one on the output, and the draft you edit. The bar under the header says which is which.
While “Map” is open, “Output” in that bar chooses what reaches the projector. “Program”: the applied map, and the show runs on, scene changes included; your edits of the wood and the circles stay in the draft. “Draft”: the scene on the map you are editing. “Outline”: the edges of the draft, white on black, for aligning on the tree. “White mask”: the draft in solid white. The last three follow every edit, and scenes and backgrounds wait. None of them changes the applied map: “Program” always brings it back. Leaving “Map” and Blackout put the output back on “Program”.
“Apply map” makes the draft the applied map, wood and circles together. “Previous map” brings back the map from before that. “Discard draft” goes back to the applied map; Undo brings the edits back. A draft that waits is also shown in “Live”, and is saved with the project. A new project starts on “Draft” (during Blackout on “Program”), so apply its map before the show. While a map is being computed, the output keeps its last picture.
Fix the projector in place. Open the “Map” tab, choose “Outline” or “White mask” as the output. Step 1 “Capture”: choose the photo of the tree; a new photo leaves the mask as it is. Step 2 “Align”: line up the base of the trunk and the main fork with the X, Y and mask scale sliders. Step 3 “Branches”: draw or adjust the trunk and branches. Step 4 “Circles”: arrange them. Step 5 “Verify”: look at the white mask on the tree, press “Apply map and go to Live”, then save the project at the top. The photo, points and controls stay on the console. The map updates with a short delay when you move points.
Click a branch to select it: its points appear, and its name stands above the list. Only the points of the selected branch can be moved. Drag a point to move it; with Shift the whole branch moves. Double-click the line of the branch to add a point. A click beside the wood or Esc selects nothing. Where branches overlap, a click takes the thinnest one. Delete removes the selected point, or the whole branch when no point is selected; Undo brings it back and selects it again. With “Points” off, branches are only selected as a whole, and a double-click adds no point. Esc or Cmd+Z during a drag puts the point back. Branches have a radius at each point. Scroll to zoom the view for precise work; the projection does not change. “Overlay” above the picture sets how strongly the mask covers the photo in the “Photo + mask” view. “Hide panel” gives the picture the room of the side panel. The arrow keys move the selected point or branch, faster with Shift. Cmd+Z undoes.
“Draw trunk” in step 3: click around the trunk and close the outline on its first point or with Enter. “Draw branch”: hold the button and trace the middle of the branch on the photo, from the thick end to the tip, then let go. The shake of the hand is taken out, and the line becomes a branch with a few points that you can edit like any other. Esc, Cmd+Z or another window drops a line while you trace it. “Pen” draws a branch point by point: click from the thick end to the tip, then press Enter or double-click.
“Start” and “Tip” set how thick a new branch is at its two ends; “Radius at the point” changes the thickness later, for the selected point. With “Keep drawing” the tool stays for the next branch until you press Esc or V. It is on for “Draw branch” and off for “Pen” until you change it, and Cmd+Z then takes back the last branch. This Mac remembers the thickness and “Keep drawing”; they are not part of the project.
While “Draw branch” or “Pen” waits for the start of a branch, a dot shows where it will begin. Green: on wood that is connected with the root; that wood is outlined. Amber: the branch will hang loose. Just beside the wood the start moves into it by itself, so that the two overlap; a start inside the wood stays where you press. Hold Option to start exactly at the pointer, with the thickness as set; the dot is white. “Fit to parent” keeps the start of a new branch at 70% of the thickness of the wood there or less. This Mac remembers it too.
With “Draw trunk” and “Pen”, Undo takes back one point and Esc cancels. A contour joins the map when it is finished.
“Set root”: click the wood where the tree grows from. Impulses and scenes run from there to the tips. Without it they start at the base of the first trunk; “Root at the base” goes back to that.
The impulse and “Grow” run along the wood to the farthest tip that is connected with the root, on a small tree as on a large one. Contours with no wood between them and the root get an amber outline in step 3, with their number and arrows to step through them. They still light up: by their distance from the root, and at the latest together with the tips. To connect one, move its thick end onto the wood, or draw a branch between them.
Mask edits are saved automatically on this Mac and come back at the next start. To move them to another Mac, save the project and open its file there. PNG and SVG are for export to other software.
Go back to the “Live” tab. The output goes back to “Program” by itself. An applied map applies to all 24 live scenes. Separate ready-made clips in your composition do not change.

KEYS
← →   previous and next scene, when the console has the focus
1…9, 0, minus and equals   scenes 1–12. Click for scenes 13–24
Q   tree on / off
G   background on / off
Shift+1…0   backgrounds 1–10
[ ]   previous and next background
A   tree auto: both lanes off and back
Shift+A   background auto: both lanes off and back
T   tap the tempo several times. “Beat 1” sets the start of the phrase
D   send an impulse from the base to the branches
S   strobe on / off
F   strobe while held
B   black frame in Tree Live, or back. It also works while the cursor is in the BPM field or a list is selected. Other Arena layers stay active
Space   pause and resume
N   in Live: fold or open the next look
L   in Live: next layout
?   list of keys
In “Map” other letters belong to the drawing, and the arrows, Space and Enter as described under ALIGNMENT:
T   draw a trunk
D   draw a branch by tracing it
P   pen: draw a branch point by point
C   add a cutout
R   set the root
Option   held while drawing: a branch starts exactly at the pointer
V   back to selecting. A drawing under way is kept if it has points enough; Esc cancels it
F   fit the picture to the view
B   black frame, as everywhere
Tab   hide or show the side panel, after a click on the picture. Otherwise it moves between the controls
“Change” changes the scene every 8, 16, 32, 64, 128 or 256 beats. The transition is set in beats.
“Demo” imitates the three bands. For a real reaction turn on “Sound” in the time strip, allow the microphone and choose the input of your sound card. Audio is analysed on this Mac, without recording or playback. The tempo is set separately, by hand or with Tap. There is no link to the Arena BPM or Ableton Link.

BUILDING
In the Sources folder run bash package.sh ./dist on a Mac with Node.js 22+ and Xcode Command Line Tools. The checks run first, and if they fail nothing is built. SKIP_CHECK=1 bash package.sh ./dist builds without them. The last check, --check, looks for Syphon.framework in a standard rekordbox 7 installation. Without it you can still use the finished HTML on its own.
The checks alone: bash check.sh, about 15 seconds. They need a git copy of the project (not the ZIP from GitHub) and Chromium for tests: npx playwright install chromium-headless-shell. They build the page and the app, compare scenes, backgrounds, entrances and flashes with approved pictures, and press keys in a real browser. They do not check sound, the Syphon frame rate or the projector.
If a picture changed on purpose, look at tests/out/report.html and approve it from the project root: node tests/update.mjs "<name from the report>". The approved pictures are in tests/baseline.
Sources/frame.json describes the order and meaning of the 92 numbers of a frame. After editing it run node gen-frame.cjs, then node build.cjs .. in the Sources folder.
PROJECT-FORMAT.md describes the .treelive project file: one tree with its photo, mask and show. Scenes, backgrounds and programs are listed in Sources/lists.js; saved files refer to them by number, so add new ones only at the end.

RELIABILITY AND LONG RUNS (24.12)
If the sound input disconnects, the levels fade and the “Sound” tab shows a message. The Syphon output does not depend on the preview and carries on by itself after a page failure: the app reloads the panel and turns Syphon and the input on again. The mask, backgrounds with their auto, circles and accents come back from the autosave, and so do the scene, the tempo, the sliders and the tree’s auto: the scenes go on changing if they did before. The strobe stays off.
The clocks of the scene and the background go back to small numbers at every change of scene or background, so motion stays smooth after many hours. If one scene or one background runs for more than 6–8 hours without a change, change it and change it back.
In the Mac app the File menu has New (Cmd+N), Open (Cmd+O), Save (Cmd+S) and Save As (Shift+Cmd+S). A double-click on a .treelive file opens it in Tree Live, and it goes to the output at once.
While Syphon is on, closing the window and Cmd+Q ask for confirmation. They also ask when the project has edits that are not in its file; those edits stay on this Mac either way, unless the question says otherwise.
Syphon.framework is looked for first in the app itself (TreeLive.app/Contents/Frameworks), then in rekordbox 7, then in /Library/Frameworks.
PNG masks from the app now have a soft edge.
