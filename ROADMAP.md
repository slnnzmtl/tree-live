# Tree Live roadmap

Goal: a VJ can map an unfamiliar tree and start a show in 30 minutes, without developer help or code changes. The projector is already mounted. The clock starts when the VJ begins taking photos and includes retakes, processing, and physical alignment.

At Tripfoundation, the operator used GPT Astra with photos from several angles and reported that the resulting map captured even the smallest branches. That gives us a workflow to reproduce. We still need to learn how much work the operator did, whether the result transfers to other trees, and whether an API can reproduce it.

## Release plan

| Stage | Deliverable | Effort estimate |
|---|---|---|
| 2.0.1 | Reproducible build and visual regression tests | 3–5 days |
| 2.1 | Portable projects and a usable manual editor | 4–6 weeks |
| 2.1.x | Compare manual, Astra, and local SAM 3 mapping on five new trees | Start alongside 2.1 |
| 2.2 | The mapping improvement that saves the most setup time | 2–4 weeks for a prototype |
| 2.2.x | On-tree correction and phone controls if field tests justify them | After 2.2 trials |
| 2.3 | Native live controls and recovery | 3–5 weeks for the first integrations |
| 2.4 | Artist release | After independent beta tests and evidence of demand |
| 3.0 | Modular rendering and extension tools | When a concrete use case requires them |

Estimates assume one developer working regularly on Tree Live. Field access and external testing can extend the calendar. Keep the first releases focused on trees and preserve the existing direct projector and Resolume workflows.

## First 30 days

| When | Engineering | Field tests and sales |
|---|---|---|
| Week 1 | Capture reference frames before changing the build. Define the project format and document the Astra workflow. | Archive the Tripfoundation photos, approved map, SAM 3 trials, and CPU comparisons. Cut a 30–60 second showreel. Arrange access to a second tree. |
| Week 2 | Build photo import, blank projects, and basic drawing. Use the existing JSON importer for the field test if the editor is still in progress. | Capture the second tree with the grid off and on from a fixed position. Time capture, tracing, processing, alignment, correction, and show setup separately. |
| Week 3 | Start Mac packaging, signing, and notarization. Prototype one improvement based on the largest time cost. | Offer one paid on-site installation and one remote mapping pilot. Continue the five-tree trial. |
| Week 4 | Test project transfer on a clean computer. Prepare an English quick-start guide and the essential controls. | Recruit 5–10 VJs for a free beta. Observe first-time users without coaching once their build passes its release test. |

The first month should produce a second working installation and a measured setup process. The full 2.1 release can follow after the remaining transfer and distribution tests pass.

## 2.0.1 — Protect the working show

Use commit fb82fd0 as the baseline. The current engine already provides 24 scenes, 11 backgrounds, independent automation, audio response, and up to six circles.

- [x] Extend the existing check harness beyond its 12-image contact sheet. Capture all 24 scenes, 11 backgrounds, four transitions, impulse, and strobe at fixed times and audio levels.
- [x] Keep the built-in and exported Tripfoundation masks as separate fixtures. Add short, long, and forked synthetic trees.
- [x] Replace line-number slicing in `Sources/build.cjs` with explicit modules and template boundaries. Keep the standalone HTML build.
- [x] Define a frame-parameter contract shared by the browser and native rendering paths.

**Release test.** Rebuild from a clean checkout. Compare frames against the baseline with a documented tolerance for GPU differences. Review intentional visual changes separately and preserve the original fixtures.

## 2.1 — Portable projects

- [x] Define the versioned `.treelive` project contract before any code reads or writes it.
- [x] Support New, Open, Save, and Save As. Allow a blank canvas or an imported reference photo.
- [x] Draw and edit a trunk and branches from scratch. Let the operator select the root point, adjust branch widths, and undo changes.
- [x] Store the reference image, geometry, root, alignment, circle positions, scene order, background pairings, automation, and tempo in one versioned `.treelive` file.
- [x] Import existing mask and automation JSON files. Isolate autosave by project and restrict Tripfoundation-specific migrations to legacy data.
- [x] Keep absolute path distance for texture detail and lightning. Use normalized root-to-tip progress for the impulse and Grow transition. Exclude empty space and disconnected fragments when finding the longest connected path. Flag broken branches for review.
- [x] Provide English labels and error messages throughout the setup workflow. Ship Tripfoundation as a sample project.
- [x] Rebuild the console after projects work, in four steps: output states and blackout everywhere, a Map tab with a draft kept apart from the output, a Sequence tab that edits a copy of the queue, and a new Live tab.

**Project test.** Transfer a new project to a clean computer, open it offline, and check the physical alignment and show settings. Switch back to Tripfoundation and confirm its calibration is intact.

**Animation test.** On short and long trees, verify that the impulse reaches the farthest connected tip while still visible and that Grow reveals distant branches progressively. Check that texture spacing and lightning targets remain stable.

**Distribution test.** For the native beta, bundle Syphon.framework, sign with Developer ID, enable the hardened runtime, and notarize the app. Test the downloaded build on a clean Mac without rekordbox. The standalone HTML build can support an earlier editor-only beta. Track those results separately.

## 2.1.x — Compare assisted mapping workflows

Start with the operator-assisted Astra process while 2.1 is in development. Get permission before sharing venue photos with an external service and crop out bystanders. Use Tripfoundation as a reference case and five unfamiliar trees for evaluation. Include fine branches, overlapping limbs, and trees with substantial depth.

1. **Capture 3–6 photos.** Place the camera as close to the projector lens as practical. Take a clear photo with the grid off for segmentation, then photograph the projected grid without moving the camera for calibration. Add left and right views or close-ups for fine branches.
2. **Keep one coordinate system.** Use the projector view and output resolution for the final map. Side views help resolve forks and occlusions. Exclude branches hidden from the projector.
3. **Generate editable geometry.** Ask for trunk contours, root position, and branch paths using the existing `[x, y, radius]` format. Record the prompt, tools, scripts, retries, and human corrections needed to produce the result.
4. **Validate before projection.** Check bounds, point counts, radii, connectivity, and unexpected overlaps. Preview the proposed map and preserve the last approved version.
5. **Check the real tree.** Project a white mask, photograph it from the reference position, and mark missed branches and spill. Review suggested changes before applying them. Keep manual editing available throughout.
6. **Test API feasibility separately.** Repeat the same inputs through a candidate API if available. Compare quality, elapsed time, retries, and cost per accepted map. Keep the operator-assisted workflow available if automation falls short.

### Local SAM 3 trial — Tripfoundation, December 2026

**Decision.** Prototype local mapping alongside the manual editor. Keep it optional while we test fine branches and measure time saved on site.

The initial interactive runs with `sam3-mlx==0.5.1` on a MacBook Air M2 took 2.8 seconds for the backlit view and 2.7 seconds for the grid view, excluding model loading. The two photos differ in viewpoint and lighting. Repeat the comparison with a fixed camera to isolate the effect of the grid.

| Photo and method | Wide branches | Fine branches | Outside guide |
|---|---|---|---|
| 0467 · backlit, SAM 3 with 13 foreground and 8 background clicks | 96.4% | 24.0% | 12.2% |
| 0467 · CPU color and texture classifier | 61.1% | 3.4% | 26.1% |
| 0469 · grid, SAM 3 with 22 clicks at the default 0.5 threshold | 0% | 0% | Empty mask |
| 0469 · same clicks at 0.0 | 99.1% | 76.2% | 74.5% |
| 0469 · CPU classifier, keeping regions with a foreground click | 85.0% | 8.4% | 8.9% |

Coverage measures the fraction of hand-traced centerline length inside each mask. Wide branches are at least 20 pixels across and fine branches are at most 10 pixels across in these photos. Outside guide measures the share of selected pixels more than 6 pixels beyond the guided mask. The CPU classifier helped shape the guide edges. These estimates describe two camera views of one tree. Only a physical projection test can establish alignment and spill.

Lowering the threshold recovered a large part of the projected pattern. A separate four-click trial covered every traced branch but put 87.6% of selected pixels outside the guide. Keep all seven predictions in `Tree-Live-SAM-results.zip` and inspect the overlays in `Tree-Live-SAM-Review.html`.

### Local prototype experiments

- [ ] **Recover fine branches.** Compare full-frame SAM 3 with overlapping crops around missed forks. Test local color and texture refinement along branch edges. Measure fine-branch coverage, spill, and time for each change separately.
- [ ] **Reduce operator effort.** Start with a few wood clicks, then add corrections for missed branches and unwanted areas. Compare iterative refinement with submitting all clicks at once. Count clicks and retries. Let the operator recover discarded fragments. Keeping only the largest region lost a real lower-left limb in 0467.
- [ ] **Combine views.** Segment the clear primary photo. Use side views to resolve forks and the grid photo to estimate alignment. Check depth-related offsets on the tree. Keep the CPU method and manual tracing available when SAM returns an empty mask or selects the projection rectangle.
- [ ] **Produce an editable draft.** Extract centerlines, junctions, and local radii from the mask. Convert them to rooted `[x, y, radius]` paths. Flag gaps, false joins, and uncertain tips for review before replacing the approved map. Test the result with Grow and impulse.

## Field scorecard

Use the same target branches for manual and assisted trials. Mark visible, projectable branches on a reference image before each run. Include fine twigs and record their results separately so a well-covered trunk cannot hide missing detail.

| Measure | Proposed target or recording rule |
|---|---|
| Total setup | Within 30 minutes, ending when the operator confirms an aligned, animated scene on the physical tree |
| AI processing | Up to 10 minutes, including model loading, retries, and conversion to editable paths. Record the initial model download separately. |
| Manual correction | Up to 10 minutes |
| Correction rounds | At most three additional white-mask checks |
| Coverage | At least 95% of the marked branch length illuminated on the intended wood |
| Spill | Record light falling outside the intended wood with backgrounds and circles off. Compare with the approved manual mask. |
| Independence | Report how many VJs finish unaided, which build they use, and where others get stuck |
| Repeatability | Report each tree, the median time, the slowest run, and any failed runs |

For direct tracing without photos, start the clock when the operator enters projection setup. Record equipment mounting and software installation separately.

## 2.2 — Choose the next improvement from field results

Use the five-tree comparison to choose one improvement for integration. Keep the local experiments outside the live renderer while evaluating them.

| Observed bottleneck | First prototype |
|---|---|
| Photos require frequent retakes | Guide the operator through a clear photo and a separate grid exposure with a reference overlay |
| Tracing takes longest and local mapping passes the field test | Add optional on-device SAM 3 mapping with click refinement, CPU fallback, and editable geometry import |
| Tracing takes longest and API results are reliable | Generate editable geometry from multiple photos inside Tree Live |
| Tracing takes longest and generated maps need extensive correction | Let the operator trace a centerline and estimate branch width from the image |
| Physical alignment takes longest | Project editable handles directly onto the tree. Use four-point alignment for a rough fit and local edits for depth differences. |
| Walking between the laptop and tree slows correction | Add phone controls for selecting, nudging, resizing, and undoing points over the local network |

**Local integration decision.** Compare median setup time across the five unfamiliar trees against manual mapping and report failures individually. Advance local mapping if it saves time, meets the 30-minute setup and 95% physical coverage targets, and preserves fine-branch coverage and spill performance against the approved manual maps. If fine tips still dominate correction time, keep local generation experimental and prioritize the editor.

**Release test.** Compare end-to-end time, fine-branch coverage, spill, and operator interventions against manual mapping. Keep the faster workflow only if it preserves alignment quality. Open and play an accepted project offline on a clean Mac without model weights or AI services. Manual setup must remain available.

## 2.2.x — On-tree correction

If correction still dominates, test a camera feedback loop. Compare a photo of the projected white mask with the target, propose local edits, and show the difference before acceptance. Keep direct editing available and stop automated suggestions after three rounds.

## 2.3 and beyond

- **2.3 — Live control.** Begin with the changes to Live that a review of 2.2 asked for, in steps that each work on their own: master brightness, clearer colours and the faults found, roomier Performance and Preview layouts, a Quick Mix the VJ arranges, and banks of scenes. Then prioritize MIDI Learn through CoreMIDI and OSC over UDP through the native bridge according to VJ requests. Test blackout, audio disconnection, window minimization, and panel recovery during a full set. Restore the project, scene, tempo, and automation after a crash. Keep the strobe off until explicitly enabled.
- **2.4 — Artist release.** Use beta feedback to prioritize portable presets, version history, complete localization, separate Syphon layers, additional resolutions, and loop export. Review Ableton Link licensing before scheduling integration.
- **3.0 — Extensions.** Extract scene modules when a new effect or contributor needs them. Test the design by adding a scene without editing unrelated scenes, then verify that 2.x projects still render correctly. The console was rebuilt in 2.1 and is being revised after an audit of Live and Sequence, in steps that each work on their own. After that, change it again only for a measured usability or maintenance problem.

## Commercial validation

Run two paid service pilots alongside a free usability beta.

| Pilot | Deliverable | Evidence to collect |
|---|---|---|
| RAPTOM Visuals | An on-site show quoted separately from the DJ fee | Booking value, preparation time, equipment, travel, on-site hours, and repeat requests |
| Remote mapping | A portable project, one alignment call, and an agreed correction allowance | Photo retakes, processing costs, support time, extra revisions, and margin |
| Free VJ beta | A tested build, sample project, and quick-start guide | Independent completions within 30 minutes and willingness to use it at another event |

Quote remote work after reviewing the venue photos. Price extra revisions and live event support separately. Test paid Artist licenses once VJs can set up independently and ask to use the tool again.

Revisit a permanent installation product when a venue requests recurring operation. Budget separately for unattended launch, scheduling, recovery after power loss, offline playback, and diagnostics.

## Open-source decision

After the pilots, decide whether to release the editor, geometry engine, atlas generator, and example scenes under an open-source license. Evaluate paid mapping services, optional AI processing, and professional integrations against actual support costs. Define licensing and contribution terms before inviting external development.

Defer general-purpose 3D mapping, custom model training, a marketplace, and a full hosted platform until field results justify them.
