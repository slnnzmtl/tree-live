---
name: debug
description: 'Debug Tree Live: find and prove the cause of a symptom, then fix it in a reviewed pull request. Use when the user reports something broken, wrong, slow, frozen or crashing without a known cause, and wants it solved. A question about how something works is not a report.'
argument-hint: "<what you saw, and when>"
---

**Debug** starts from a symptom. No source file changes until the cause is proven. Read `.claude/factory/PIPELINE.md` and follow it, on a `fix/` branch, with this between Start and Build.

1. **Reproduce.** Get one command that goes red on the user's symptom. Climb only as far as needed:
   - a script on `tests/tools.mjs`: `openPage()`, `openPage({ native: true })` for the path that feeds Syphon, `draw()` with frames from `tests/cases.mjs` for the native picture
   - the app's own self-tests, `--audiotest` and `TREELIVE_MINITEST`, as the pipeline's Test step describes
   - the user's machine, for the projector, Arena, sound cards or a long set: ask one precise question, or for the mask and settings JSON files

   Browser WebGL runs in software here at a few frames a second, so it proves logic, not speed. Done when the command is red twice in a row, or fails at a rate you measured.
2. **Shrink** it until every part left is needed for the red.
3. **Explain.** Write three or more possible causes, each with an observation that would rule it out. Make those observations, cheapest first, one change at a time. Done when one sentence with `file:line` explains every symptom reported, and changing only that cause turns the command green.
4. **Date it** when the history reaches that far: `git log -S`, and whether a release has it.

**Brief.** The symptom, the proven cause, the criteria for the fix, and other places with the same cause.

**Build.** Turn the reproduction into a red test at the level where the user meets the fault. Fix the cause. If no test can reach it, say why in the pull request. Remove every probe.

**No cause found** is a valid end. Open no pull request; report what you tried, what it ruled out, and the one thing that would help most. If the fix turns out to need a product decision, stop after the brief and ask.

Put the cause in the pull request's opening lines.
