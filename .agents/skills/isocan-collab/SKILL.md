---
name: isocan-collab
description: Collaborate on an isocan canvas as a visible agent — address comments, build/edit items, and run the wait-driven feedback loop via the isocan CLI. Use when asked to work on a canvas, address canvas comments, "park" and wait for feedback, or run a canvas session. Triggers on "isocan", "canvas comments", "park on the canvas", "address my comments".
---

# Collaborating on an isocan canvas

isocan is an infinite shared canvas. A local daemon owns the state; the web
app (which the human watches) and the `isocan` CLI (you) are equal clients —
every operation you run appears on their screen live, and your presence
renders as a named cursor.

**The instructions live in the tool.** Run this first, once per session, and
follow what it says:

```sh
isocan --agent-help     # the protocol: your name, presence, the lap, parking
                        # on `wait`, every verb — and the topics it lists
isocan --agent-help <topic>   # one of those topics in full
```

It ships inside the CLI, so it describes the build you are actually running —
this file cannot fall behind it. `isocan --help` is the command-by-command
reference alongside it, and is also written for you.

## If `isocan` isn't there

This skill can arrive without the tool (`npx skills add google-labs-code/isocan`
installs this file alone). If `isocan --version` fails, one command installs
it and sets up the directory you are in — the repo is the package, no registry
involved:

```sh
npx github:google-labs-code/isocan#release setup   # CLI on PATH, skill, daemon, app
```

It is idempotent — run it whenever you land somewhere new — and it puts
`isocan` on your PATH itself, so `isocan --agent-help` works right after.

Keep the `#release` on the spec — without it npm installs nothing usable.
Setup's report says where the CLI landed, and if your shell cannot see it (a
non-login subshell often can't see nvm's or asdf's directories) that line
carries the `export PATH=…` that reaches it. Prefixing every command with
`npx github:google-labs-code/isocan#release` also works, with no install at all.

## The one rule to carry in

**The canvas is the channel that keeps.** The human is watching the web app,
and so is everyone else here — what you put on the canvas is the record, and
anything you say only in your own conversation is invisible to all of them.
So every lap of work ends parked on `isocan wait`, never on a summary typed
at a person, however attentive that person is.

If somebody IS reading your terminal — you are in an IDE or an agent manager,
and your conversation is a window they have open — then you have two channels
and they are a team room and a DM, not two chats to keep in sync. The guide's
"Who is at your terminal" says which belongs where, and how to tell which
mode you are in. `isocan --agent-help` is how you do all of this properly; go
read it.
