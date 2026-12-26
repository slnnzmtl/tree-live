---
name: feature
description: 'Build a feature for Tree Live: from a brief the user agrees to, to reviewed pull requests. Use when the user asks to build or continue a roadmap item, a new scene, background or control, or a redesign. Discussing or planning ideas alone does not need it.'
argument-hint: "<roadmap item or idea>"
---

A **feature** changes what the program does, so the user agrees to the brief before you build. Read `.claude/factory/PIPELINE.md` and follow it, on a `feat/` branch, with this for Brief and Build.

**Brief.** Look up facts yourself; ask the user only for decisions, each with your recommendation. Cover:

- what the VJ sees and does, step by step, including empty, busy, cancelled and failed states, and what the audience sees meanwhile
- the Mac app and the standalone HTML version: the same in both, or why not
- saved masks and settings files: what happens to those of the released version, and what an older version does with new ones
- automation, sound and keys, where the feature should answer to them
- what is left out

If the roadmap puts a field test or a trial in front of the item, say so first. If how it looks is the question, make a rough version, show pictures of it from `shots.mjs`, and let the user choose.

Slice anything over about 800 changed lines into pull requests that each work on their own, in order. Show the brief and the slices, then **wait for the user's yes**. This run builds the first slice; name the next one at the end. A later slice starts from `main` after the one before is merged.

**Build.** One criterion at a time: red test, code, green, commit. When a roadmap item's whole text is true, tell the user it can be ticked, or tick it in the same change if `ROADMAP.md` is tracked. When building shows the brief was wrong, change the brief with the user first.
