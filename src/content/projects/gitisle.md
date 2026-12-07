---
tagline: Your GitHub pull requests, live in your Mac’s notch
logo: gitisle
title: GitIsle
created: 2026-10-11
modified: 2026-12-07
published: 2026-10-11
url: https://gitisle.ppazosp.dev
description: A free, open-source macOS app that shows GitHub pull requests in your Mac’s notch and lets you manage them there.
tags:
  - tools
  - open-source
  - agents
# old URL from before the posts/ and projects/ folders
aliases:
  - gitisle
---

GitIsle is a native macOS app that turns your Mac's notch into a live view of your GitHub pull requests. It stays invisible until something happens, then shows what's merging, which checks are running, and what needs you. When something does need you, you can usually deal with it right there.

[gitisle.ppazosp.dev](https://gitisle.ppazosp.dev) · [GitHub](https://github.com/ppazosp/gitisle)

## Why

Once agents write most of your code, the bottleneck moves to the PRs. You have several open at once, some in the merge queue, some waiting on checks, one waiting on a review. Keeping track means living in GitHub tabs, refreshing to see whether something merged or failed. I wanted that state somewhere I'd see it without looking for it, and the notch was sitting there doing nothing.

## What it does

- **Invisible at rest.** With nothing going on, the island is just the notch.
- **Live work.** While your PRs merge or run checks, the island shows their number with a timer or check progress, taking turns when there are several.
- **Banners.** New PRs, drafts marked ready, PRs ready to merge, merges, failed checks, review requests and preview deploys slide out of the notch one at a time. Click one to open the PR or the preview.
- **Inbox and activity.** Open the island to see what's waiting, or browse your PRs three ways: grouped by repository, as a board (draft, open, merging, merged), or as a commit graph where each open PR branches off main. Search by title or number, and filter by state, repository or time.
- **A page per PR.** Its checks, with a failed Actions log opened right where it broke. Its files and diffs, in one column or side by side. Its reviews and comments, with a box to add one, and the stack it belongs to.
- **Ship from the island.** Mark a draft ready, add it to the merge queue, merge it with a press and hold, or turn it back into a draft. Re-run failed checks in a click. You can do the same from the list, or by dragging a card to another column on the board.
- **Share cards.** Turn a merged PR, or a batch of them, into an image to post.

GitIsle changes something on GitHub only when you click to. It never acts on its own, and only shows the actions GitHub allows you on that PR.

## How it works

It's Swift 6 and SwiftUI, and it talks to GitHub through your existing `gh` login, so there's no account and no GitIsle server. Every minute it runs one cheap query to see which PRs changed, and reads only those. PRs that are merging or running checks refresh every 10 seconds. That keeps it around 9% of your hourly GitHub API budget while something is active, and under 2% otherwise.

There's no telemetry. Updates come from GitHub releases, and GitIsle only installs one if it carries its release signature.

## Install

You need macOS 14 or later and the GitHub CLI, signed in.

```bash
brew install gh && gh auth login
brew install --cask ppazosp/gitisle/gitisle
```

Or use the install script:

```bash
curl -fsSL https://gitisle.ppazosp.dev/install.sh | bash
```

There's also a DMG on the [releases page](https://github.com/ppazosp/gitisle/releases/latest). MIT licensed.
