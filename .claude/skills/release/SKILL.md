---
name: release
description: 'Release a version of Tree Live: version bump pull request, Mac app and HTML package, publishing on GitHub. Use when the user asks to bump the version, build or package the app for release, or publish it.'
argument-hint: "[version]"
---

A **release** has three parts: *Prepare* ends at a pull request, *Package* builds from it for the user to try, and *Publish* starts once it is merged. Any part starts only on the user's own ask in this session.

Find where you are, after `git fetch origin --tags`:

- An open pull request changes the version in `Sources/Info.plist`: go to *Package*.
- That version on `origin/main` is newer than the newest tag: go to *Publish*.
- Otherwise: *Prepare*.

## Prepare

Read `.claude/factory/PIPELINE.md` and follow it, on `release/<version>`, with this for Brief and Build.

**Brief.** List what changed since the last tag, by what the VJ notices. Take the version from the user, or propose one from that list and the stages in `ROADMAP.md`. Name open pull requests that will miss it, and ask whether to wait. Criteria: the version is the same everywhere, `README.txt` covers every change users notice, and masks and settings of the last release still load.

**Build.**
- Set `CFBundleShortVersionString` in `Sources/Info.plist`, raise `CFBundleVersion` by one, and set the first line of `README.txt`. A new major version also changes the header text in `Sources/shell/header.html`. Build `Tree-Live.html` again.
- Load a mask and a settings file saved by the last release's `Tree-Live.html` (`git show <tag>:Tree-Live.html`) into the new page.
- The reviewer reviews everything since the last tag, `git diff <tag>...<commit>`, not only this branch. Say so when you start it.

Then go on to *Package*.

## Package

Work in the release worktree. Run `.claude/factory/package.sh <version>` there. If `output/release-<version>/commit.txt` already holds the pull request's commit, it is done. Give the user the app's path and the checks only a person can do: Syphon in Arena, the projector, real sound, and a long run. Pass on the warnings about saved settings and the microphone from the pipeline's last step.

Tell the user to merge once they have tried it, and then to run `/release` again.

## Publish

1. The packaged commit must be what is on main: `git diff --quiet <packaged commit> origin/main`. `commit.txt` beside the zip holds that commit. When they differ, or there is no zip, check out `origin/main` in a new worktree, run `check.mjs` and package that.
2. Write the notes in a temporary file, in the shape of the last release (`gh release view`): what each download is, macOS and Apple Silicon needs, that it is signed locally and not notarized, what Syphon needs, then the changes and the SHA-256 of both files.
3. Show the user the notes, the commit, and what nobody has tested. **Then wait for their "publish" in reply to this.** The request that started the skill does not count, even if it said publish.
4. `gh release create v<version> <zip> <Tree-Live.html> <Palm-Live.html> --target <full sha of origin/main> --title "Tree Live <version>" --notes-file <file>`, all three files from `output/release-<version>/`.
5. Check it: the uploaded files' digests equal the local SHA-256, the tag is on that commit, and the release is the latest.

Report the link and what is still untested. Offer to remove the release worktree and branch.
