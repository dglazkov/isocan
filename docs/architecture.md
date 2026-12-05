# The architecture

The [journey](projects/multiuser/journey.md) is the experience; the design
docs under [`projects/`](projects/) are the mechanisms; this doc is the
physical realization — what actually runs, where, on whose infrastructure. It is
a **living doc with a specific contract**: the whole system is mapped
here now, and the map changes only when reality produces something we
didn't see coming — never because a region was left blank to fill in
later. The record of what moved it lives in the phase findings of
[the multiuser phases](projects/multiuser/phases.md): a finding that redraws
the map edits this doc in the same change.

The same system is drawn as instruments on the
[\[isocan\] System design](https://isocan.io/p/prj_6fgykNN1_m) canvas — the hourglass, the
life of an operation, the door, the two ledgers, home and replica, the
storage seam, the GCP map — each screen citing the files it was read from.
Drive that first if the names here do not yet mean anything; this doc is the
one that has to stay exact.

## One word each

Three nouns, one meaning apiece (#135,
[the count behind it](research/2026-09-06-project-and-canvas.md)):

- **Canvas** — the surface: items, threads, a viewport, presence, an oplog.
  What you are on, what you switch between, what an agent is enrolled on;
  `--canvas <ref>` on every verb. Its record (title, properties, who touched
  it last) is core's `Canvas` type, which the web store calls `record`.
- **Project** — the directory (or repository) that holds canvases: one
  today, several later. `.isocan/project.json` is its marker.
- **Space** — an access grouping across canvases: who may enter, never where
  the files are. A canvas is in exactly one project and any number of spaces.

The rule: "canvas" in every sentence a person or agent reads, unless the
sentence is about the directory. "Project" survives on the wire because the
wire is durable and names the container — the `project.*` ops,
`/api/projects`, `/p/`, the snapshot's `project` field, `defaultProjectId` —
and none of those is renamed. `test/one-word.test.ts` holds the README, the
agent guide, the CLI's strings and the web app's strings to the rule.

## Givens

- **Google Cloud**, one region (`us-west1` — compute, Firestore, and
  buckets co-located), **isocan.io** as the domain.
- **Firebase is sanctioned.** One clarification owed to history: the
  reversed 2026-08-21 design put Firestore *between clients* — a mirror
  and mailbox the protocol depended on. That reversal stands. Here
  Firestore sits *behind* the home daemon as its disk; no client ever
  touches it, and the protocol never learns it exists.
- Constraints inherited from the journey and designs, not re-argued:
  the home is an ordinary isocan daemon (the deployment-detail thesis);
  people enter through one origin — **per canvas**, and phase 10.3 is
  where that had to be said out loud: the constraint was never about the
  daemon, it is that a given canvas has exactly one door, so its badge
  cookie, its service-worker registration and its IndexedDB replica live
  in one origin's storage. A daemon therefore serves pages for the
  canvases whose home it is and signposts the ones it does not hold,
  which is how it can serve pages while being somebody's replica at the
  same time; each canvas has a single writer; the
  two-ledger rule (canvas state replicated, desk ledgers
  innkeeper-private); presence is ephemeral and never written; isocan
  never runs compute; and the protocol admits any innkeeper —
  commitment 2 is a test this doc must keep passing.

## The stack

The web and CLI use the same daemon/API vocabulary. `@isocan/mcp` adapts that
API to stdio tools and current canvas/Context resources; it owns no canvas
state. Explicit per-call session keys select durable `mcp:` agent claims,
and calls without them retain ambient identity. A known canvas ID goes to
admission directly; discovery controls lists rather than removing the
known-address door. Shared context assembly and feedback addressing remain
in API/core. A feedback call's deadline covers connection setup, admission
and polling, and its cancellation reaches HTTP as well as held daemon watches.

Personal memory adds private Desk records for stable owner/source bindings,
concrete link consent and source-specific agent delegation. A first explicit
use reserves its birth identity before the writer creates it without a link
grant or inherited space. FileDesk serializes one daemon's callers; CloudDesk
transactions also coordinate independent instances. Metadata lifecycle checks
and a narrow reserved-birth recovery distinguish an interrupted birth from a
deleted dataset. Joined owners keep all existing datasets.

Core defines contributed pieces and provenance; the browser-safe
`@isocan/api/context` leaf assembles local, inherited and explicitly authorized
personal layers for both clients. Personal reads validate the current caller,
destination edge and home-owned consent before opening source data. Automatic
linked previews and inheritance classify their sources first and remain
redacted for personal or unknown sources. Browser private text exists only in
the current Context inspection; shared canvas state and frozen requests do not
acquire it.

Ordinary inherited Context adds a bounded metadata head from
`GET /api/projects/:id/context/recap`. The canvas's writer queue
captures current and archived operations coherently with GC, and core validates
the required recent range before calculating it. Missing history is unavailable,
not an empty summary. The backing still materializes its archive; only the
response is newly bounded. Context-only assembly and a deferred report leaf
keep design resolution and automatic source classification history-free.

The shared API security hooks classify the route Fastify actually matched,
including decoded parameters, so encoded static URL segments receive the same
badge, Origin, admission, lifecycle and source checks as canonical requests.
Forwarding retains the actual URL. The ordinary recap route forces personal
exclusion before generic source-loading hooks and repeats it in the queue.

MCP's `read_personal_context` adapts that same authoritative read. A claimed
session and concrete destination card are required; the resolved destination
handle carries the actor and cancellation through the request. Pagination and
current-piece provenance remain the API's contract, and no tool adds a second
permission decision or changes frozen request content.

MCP excludes personal sources from ambient resolution and carries an immutable
actor and read/edit/own ceiling on explicit requests. The HTTP boundary checks
that restriction before admission or source reads and again at queued writes;
forwarding carries it to the authority rather than reading a retained replica.
A replica retains only source/home classification to prevent automatic link
migration, never ownership or delegation authority. Personal canvases refuse
ordinary teleport because it cannot transfer these private custody records.

Inbox assembly also belongs to the daemon. CLI and web ask the same route;
each remote canvas is read through its authoritative home connection with
that home's admission and operator checks. The response includes private
visit marks and explicit unavailable canvases. A visible browser polls every
30 seconds without writing marks. Marking a visit routes by that canvas's
home, independently of the other homes the replica happens to hold.

Modules also remain clients. They can carry bounded assets, declare validated
data contributions, fill dialogs and ask the person's rc for installed
templates. The template's directory and rc configuration exist before
enrolment is published. Arena creation uses core's explicit prepared forest
and one bounded group operation; removing the module leaves ordinary files,
properties and reactions in the log.

| layer | choice |
| --- | --- |
| language / runtime | TypeScript on Node 24 (`.nvmrc`), run with `tsx` as today — the container pins the toolchain, and an always-on instance makes cold-start economics moot |
| the home | the existing daemon (`@isocan/server`), containerized, on **Cloud Run** — one service, **exactly one instance** (min = max = 1, CPU always allocated, concurrency raised for sockets) |
| op durability | **Firestore** (native mode) — one document per op |
| blobs, snapshots | **Cloud Storage** — one bucket per environment |
| desk ledgers | **Firestore** — badges, grants, attestations, registrations, audit; registration launch tokens wrapped by **Cloud KMS** |
| attesters | **Firebase Auth** — magic-link email (the floor), Google, GitHub |
| front door | global external HTTPS load balancer + Cloud CDN + managed cert → serverless NEG → the Cloud Run service. **On prod the LB is the only way in** (`--ingress=internal-and-cloud-load-balancing`): the `*.run.app` URL reaches the service around the balancer, and on that path the door's rate limit keys on a caller-supplied forwarded chain. Dev stays open, having no strangers to protect from |
| content origin | **isocan.store** — a second *registrable* domain (not a subdomain: cookies scope to parents), one more managed cert and one host rule on the SAME load balancer to the SAME Cloud Run service. Item content is framed from here so that `allow-same-origin` grants a page an origin with nothing in it; the daemon tells the two Hosts apart by `ISOCAN_CONTENT_HOST` and serves that one blob bytes and nothing else. Reads there carry a five-minute HMAC the badged app origin minted — `docs/projects/multiuser/content-read-auth.md`. Prod only; dev proves the split on a second loopback port instead |
| secrets | Secret Manager (GitHub app credentials and kin) |
| deploy | **Cloud Build triggers** on the GitHub repo — push to `green` (main's own commit, moved forward by CI once the suite passes) builds and deploys dev; prod promotes only by an explicit gesture (`git tag -f prod green && git push -f origin prod`) — NOT the `release` branch, which CI regenerates from every main commit: it is the CLI distribution branch, not a gate; build → Artifact Registry → `gcloud run deploy`, all inside GCP on a build service account, so no cross-cloud credentials exist at all |
| environments | two GCP projects: `isocan-io-dev` at dev.isocan.io, `isocan-io-prod` at isocan.io (both live since phase 14; the ids carry the domain, because `isocan-dev` is ambiguous about whose isocan it is) |
| observability | Cloud Logging + Error Reporting, uptime check on `/api/healthz` — see the note below |
| infra as code | `infra/` — small idempotent gcloud scripts; Terraform waits for a second operator |

**Why the health check is `/api/healthz` and not `/healthz`.** Two
reasons were given for this, one of them has since stopped being true,
and the surviving one is the better of the pair — so both are kept, in
order, rather than the dead one being quietly deleted.

The reason that has expired: **Google's frontend used to claim the exact
path `/healthz`.** Measured on the dev home 2026-08-22 — `/` 200, an
unknown path 200 through our SPA fallback, `/healthz/` 200, `/HEALTHZ`
200, and `/healthz` a branded 404 that never appeared in the container's
request log. Re-measured 2026-08-23 against the same home, and it is
gone: `/healthz` now returns **the daemon's own body**, `pid` and
`root: /app` and all, byte-identical to `/api/healthz`. What changed —
Google's frontend, or something in the load balancer between the two
measurements — is not established, and that is the point: it is not
ours to control and it moved under us inside a day.

The reason that stands, and always did the real work: **`/api/` is the
one prefix the SPA fallback does not answer with a cheerful 200.** The
same re-measurement makes this sharper than before — `/healthz/` and
`/HEALTHZ` return 1001 bytes of `index.html`, not health JSON, so a
check pointed at a near-miss path is green forever and cannot fail for
the right reason. If the handler ever vanishes, `/api/healthz` goes red;
a check on some bare `/health` gets the app shell and never does. That
argument never depended on the frontend at all.

`/healthz` is unchanged and stays the localhost path — the CLI's whole
daemon lifecycle probes it against 127.0.0.1, where no frontend is in
the way. `healthPath()` picking `/api/healthz` for a remote address is
therefore **defensive rather than necessary today**, and worth keeping
on those terms: the behaviour it guards against existed, went away
without notice, and can come back the same way.

Two roads not taken, each in one line. **A VM with a persistent disk**
would run today's daemon unchanged, but buys OS care, a deploy story,
and a single disk as the only copy — and the storage adapter it avoids
is work the two-ledger rule wants anyway. **Firebase Hosting** cannot
carry the WebSocket and would split the one origin in two; the daemon
already serves its own shell, and the CDN in front of it does the rest.

## The home, physically

```mermaid
flowchart LR
    subgraph clients["clients — all speak the same ops"]
        B["browsers<br/>(web app + service worker)"]
        LD["local daemons<br/>(home to some canvases,<br/>replica for others)"]
        TC["thin CLIs<br/>(cloud agents)"]
    end
    B --> LB["isocan.io<br/>HTTPS LB + CDN"]
    B -->|"item frames only,<br/>signed URLs"| CO["isocan.store<br/>same LB, same cert store"]
    LD -->|"per canvas's home"| LB
    TC --> LB
    CO --> CR
    LB --> CR["Cloud Run — one instance<br/>the daemon: door · engine (single writer) ·<br/>presence hub · WS rooms · shell"]
    CR --> FS["Firestore<br/>oplog docs · desk ledgers"]
    CR --> GCS["Cloud Storage<br/>blobs · snapshots"]
    CR --> KMS["Cloud KMS<br/>launch-token wrap"]
    CR -.fires dispatch.-> HOOK["launch hooks<br/>(repo CI, harness clouds)"]
    FBA["Firebase Auth"] -.ID tokens, verified once.-> CR
```

The `LD` box is a **role, not a state**, and since phase 10.3 that is
literal: one local daemon is the home of the canvases born on it and a
replica for the ones it joined, holding one link per home its
`~/.isocan/homes.json` names. So its arrow is labelled per canvas rather
than per machine: a laptop with work at dev and work at a team's own home
draws two arrows out of that one box, and the canvases it is itself the
home of draw none at all — nothing about them leaves the machine.

The process is still one daemon. Everything that makes it correct
stays in-process exactly as it is today: the engine's writer queues
(one per canvas — see below), the presence hub, the WS rooms, undo stacks, GC. Google
Cloud replaces the daemon's *disk*, never its judgment. The shape of a
deploy is the shape of a crash — which the next two sections make into
a feature rather than a risk.

## Storage: the Store grows a second backing

`Store` is already the seam — the engine mutates nothing except
through its methods. As of phase 1 it *is* an interface, with room for
two backings: **FileStore** (today's code, unchanged, and still the
default — any innkeeper with a disk runs a complete home) and
**CloudStore** (what the hosted home configures). The mapping, file by
file:

| FileStore | CloudStore |
| --- | --- |
| `oplog.jsonl` append + fsync | `canvases/{id}/ops/{seq}` — one create-only document write; the ack is the fsync. The seq is zero-padded (`ops/000000000041`), because document ids sort lexicographically and `ops/9` would otherwise sort after `ops/10`; the entry itself rides as an opaque JSON string, so a new `Operation` shape can never break persistence, with `seq`/`ts`/`actorId`/`opType` denormalized beside it for the console. An entry over ~900 KiB spills its bytes to `canvases/{id}/ops/{seq}.json` in the bucket — object first, document second, so the ack still means durable |
| `oplog` compaction — atomic rewrite of the live file | **advance a horizon; delete nothing.** The cloud has no equivalent of the file rewrite, and it must not grow one: deleting an op document frees its id, and a create-only precondition on a free id passes, so a stale writer could re-claim a compacted-away seq and succeed. Compaction appends the dropped entries to `oplog-archive.jsonl`, marks their documents compacted, and advances `compactedThrough` on the canvas document; boot reads `where("seq", ">", compactedThrough)`, which is what compaction is FOR in the cloud, where there is no file to keep small. Every seq ever used stays claimed forever, and the precondition is absolute rather than horizon-limited. The lever if a rollout ever proves nastier: assert `seq === lastSeq + 1` inside a transaction with the create — strictly stronger, at two round trips per op on the durability path |
| `canvas.json`, `trash.json` snapshots | GCS objects (snapshots can outgrow Firestore's document limit; the oplog is truth, snapshots are a fast boot) — and **debounced**, because a full-canvas object write on every op would put a bucket round trip on the latency path for data that is derived. The engine still calls `saveSnapshot` after every op and cannot tell; the backing flushes on a count, a timer, idle, and shutdown. The visible consequence: a cloud boot routinely replays a tail where a file boot does not, so recovery stops being the exceptional path and becomes the everyday one — which is what min-instances 0 on dev already wanted |
| `project.json` | the `canvases/{id}` document, written when the metadata changes rather than once per op — a single document has roughly a one-write-per-second ceiling, and the oplog is what carries the per-op rate |
| `project.delete` — soft, the directory moved aside (which frees the id) | soft too — `deleted: true` on the canvas document, ops untouched. The id therefore stays **taken forever**: its seqs are still claimed, so re-creating it is refused with `duplicate-id` rather than being fenced. The one place the two backings differ in what they *allow*; canvas ids are minted, never chosen, so nothing reaches it |
| `blobs/<sha256>.<ext>` | GCS objects, same content addressing |
| `blobs.json` index | `canvases/{id}/blobmeta/{hash}` — one doc per blob, no read-modify-write of a shared index. Costlier than it looks: `Engine.gc` drove that read-modify-write from *above* the seam (read the whole index, age each blob, delete, write back), so this row was not a schema swap behind an unchanged method. Phase 4 moved it: the seam now says `listBlobs` and `deleteBlobs`, the policy stays in the engine where `gc.test.ts` already tests it, and no shared-index concept crosses in either direction |
| `summaries/<id>/<key>.json` | `canvases/{id}/summaries/{key}.json` in GCS — Semantic Zoom's content-addressed summary cache (`touch` stamped on `customTime` so GC ages unused summaries the same way on both backings, and `purgeCanvas` deletes the prefix alongside `blobs/`) |
| `actors.jsonl` + `actors.json` | same op-docs-plus-snapshot pattern, for the registry's public face (ids, names, colors); the claims half re-keys onto `badges/` — the two-ledger split, drawn in code |

The durability contract is unchanged: an op is durable **before** it is
broadcast — `appendLineDurable`'s fsync becomes a Firestore write ack.
And boot is the crash-recovery path that already exists: load the
snapshot, replay the oplog tail through the reducer. An instance
restart, a deploy, a crash — all the same path, now reading from GCS
and Firestore, and already tested every day by the file backing.

**What a replica of a given home holds, as of phase 6.** "A replica" is
a role a daemon holds toward **one home and the canvases recorded as
that home's** — never a state a whole machine is in, which is what phase
10.3 deleted — so everything below is about one such relationship, and a
daemon in three of them has three of these stories at once. "Canvas
state replicates through the store" is true of the state and not of the
history. A joining replica can only present cursor 0, and the connect
handshake answers a cursor it cannot serve with a snapshot — so a
replica's oplog begins at the moment it joined, and a replica that ever
falls behind the home's compaction horizon is re-snapshotted and starts
again from there. State converges exactly; the log is a cache, never a
claim to the whole history. Nothing downstream depends otherwise — undo
and redo are the home's, and `wait` and `tail` are cursor-based — but
"sovereignty by replica is also disaster recovery" is a claim about the
canvas, not about its oplog, and this is the line that says so.

**Which canvases a replica holds, as of phase 8 — narrowed again in
phase 10.3.** Not "the ones its home will show it" — **the ones it was
let into**. A replica's sweep asks its home `GET
/api/projects?reach=admitted`, which is that badge's admissions and
nothing else, and unions the answer with the canvases this machine has
**recorded** as that home's: `~/.isocan/homes.json`, one row per canvas,
written at binding — a birth, a join, a redeemed pass — and never
inferred. That local half used to be *everything on this disk*, and with
one home per daemon the two were the same set. With several they are not,
and the old line has a dev link dialling a prod canvas: a 404 is the good
outcome, and the bad one is the clone-and-twin shape, where the wrong
home answers with a **snapshot** and `adoptRemoteSnapshot` overwrites the
local copy with a stranger's canvas of the same name. The narrowing is a
data-loss fix, not tidiness.

What that half was there for is **preserved, and stronger**: a home that
is down still cannot make a laptop forget its work, because the record is
now a durable row rather than a set derived from a listing at sweep time.
A canvas born here still survives on two legs, one of them replaced — the
row written at birth naming this home, and the `{root: "created"}`
admission the home wrote when it was made; "it is in the local store" was
the leg that had to go, because that is precisely what must no longer be
enough.

And the union gained an arbiter. A canvas the home offers that this
machine has recorded as living **somewhere else** — or as living right
here — is **refused rather than adopted**: not dialled, and said out loud
once, naming both addresses and the id. Two homes claiming one canvas id
is the twin case; it belongs to phase 13's re-homing, a poll cannot
resolve it, and silently adopting either is the worst outcome available,
because the loser's copy is overwritten with nothing anywhere saying so.
A log line and not a throw — the other canvases at that home are
innocent.

Hosted discovery now includes admissions, named canvas/group/space grants
and creator floors. Link grants answer a known address and never supply an
ordinary hosted working directory, including explicit `?reach=admissible`
requests. The same
boundary governs homes, presence whereabouts, takedown lists and unscoped
oplog watches. Named watch targets retain the entry door. Link candidates
are excluded before choosing a discovery grant, so a stronger link cannot
hide a valid named invitation.

Public is a separate home catalogue (`GET /api/public`), not a discovery
scope on that working list. A concrete canvas link at read/view carries an
optional latest listing decision `{listed, at, by}`. FileDesk journals its
atomic change; CloudDesk transacts the grant row. Revocation clears consent,
replacement starts unlisted, and indexed grant candidates are rechecked
against metadata-only `Store.canvasRecord`, home authority and refusals.
Catalogue reads admit nobody and read no snapshots, blobs or thumbnails.
The unsigned `/public` page and signed-in home section render the same narrow
DTO; public responses and canvas entry HTML send noindex instructions.

A loopback-bound daemon retains its local shelf: a local browser sees what
its own machine holds, including a canvas the CLI created under a different
badge. `?reach=admitted` remains narrow for replicas. `?reach=here` additionally
limits the answer to canvases this daemon is the home of; the web list needs
that limit because its client-side links would otherwise open stale local
replicas. An arrival that
holds only an ADDRESS — a cloned `.isocan/project.json`, a pass-less
`isocan setup` — asks for that one canvas by name (`POST
/api/home/join`), and the home runs the same door test it would have run
when the sweep dialled. **This is what makes the pass load-bearing**:
redemption is what writes the admission that a machine then mirrors.

**Deploy overlap is the one moment two instances exist.** During a
rollout the old instance drains while the new one starts. Two writers
against one oplog is the disaster the whole design forbids, so the
schema forbids it structurally: the op document's id *is* its seq, and
the write carries a create-only precondition. A second writer does not
interleave — it errors loudly and re-syncs. Ordering authority stays
in-process where it always was; Firestore is durability, not a judge.

What "errors loudly and re-syncs" means, concretely, as of phase 4:
`ALREADY_EXISTS` becomes an `OplogFencedError` — its own error with its
own wire code (`writer-fenced`, a 409), distinct from every validation
failure precisely because the one thing a client must never do with it
is retry. The daemon drops that canvas's runtime, so the next request
re-loads from the store and numbers itself from the winner's log.
Nothing was applied: the append happens *before* in-memory state is
touched, so a fenced writer is merely stale, never inconsistent. The
re-sync is per canvas; process-level fencing — a draining instance that
stops serving, or exits — is a rollout question and belongs to the
phase where a rollout exists.

**The reader's half of the same overlap, found the hard way (#85, 1 Sep
2026).** "Errors loudly and re-syncs" covers the *writer*: a fenced append
drops the cache. A draining instance that nobody writes through never
appends, never gets fenced, and keeps a cache that agrees with its own
frozen rooms — while holding, for up to an hour (Cloud Run's request
timeout, and a WebSocket is one request), every socket that was open
before the new revision took the traffic. The tab reads "live", the
canvas stops, a reload lands on the new instance and shows everything.
So the heartbeat's tip is read from the **store**, never from the runtime
cache, once per open room per beat; an instance that finds its cache
behind what it just read drops the cache and closes the room with
`WS_BEHIND` (4409 — the 409 the write path's fence already wears), and
every client redials at once through the load balancer. The hello and
the beat also carry the instance's revision (`K_REVISION`), so a freeze
can be attributed without a repro. `packages/server/test/rollout.test.ts`
is the shape with two daemons over one store.

## Single-writer on a platform that wants to scale

Why one instance is correct and not a compromise: the engine's writer
queues, presence, and rooms are in-memory state that one process keeps
consistent for free. The moment there are two instances, every one of
those needs a coordination story — so there is one instance, and the
ceiling is stated in numbers instead of hidden.

**One writer queue per canvas, not one per daemon (24 Sep 2026).** The
engine serialized every write on the daemon through one promise chain
until a forwarded write — which holds its turn across the round trip to
its home — was measured pausing writes to canvases homed on the same
machine (lessons #95, #98). `packages/server/src/writers.ts` is the
mechanism and the `Engine` class comment is the policy:

- a canvas's writes — submit, undo/redo, entries and snapshots arriving
  from its home, delete, blob index writes, GC, teleport and adoption —
  queue on that canvas alone, so seq order, op groups and undo are
  exactly what they were;
- the home-scoped identity state (the actor registry and the desk's
  claims) is one more queue, `HOME_KEY`, which canvas writes only read;
- a personal workflow takes its destination canvas plus a personal key,
  and a personal birth — which cannot name its canvases up front — takes
  every queue at once (`exclusive`), the old chain for one task.

A task that needs several queues registers on all of them in one
synchronous step and only ever waits on tasks registered before it, so
there is no acquisition order to get wrong and no cycle to deadlock on.
`settled(canvasId)` drains one queue (a home link's dial asks it before
reading its cursor); `settled()` drains every queue (shutdown).

**The ceiling.** Cloud Run tops out at 1000 concurrent requests per
instance, and a WebSocket holds one for its lifetime — so the ceiling is
roughly a thousand simultaneous sockets, minus long-polls.

**What counts as one, corrected 2026-08-24 (phase 10.3).** This line used
to read "every person is one socket, every thick daemon one, every thin
agent one", and the middle third was never true: `/ws` is **per canvas**,
so a thick replica holds one socket per canvas it carries, not one per
machine. A laptop replicating twelve canvases is twelve of the thousand.
The unit is a **(replica, canvas) pair**, and it always was — phase 6
built `HomeLink` with a socket per canvas on its first day, and nobody
went back to the arithmetic. A person is genuinely one (a tab shows one
canvas), and a thin agent is genuinely one; it is the machines that were
undercounted, which is the wrong direction for a ceiling to be wrong in.

Phase 10.3 changes the shape of that count without changing its total: a
daemon's sockets now divide across the homes it dials, so **a given home
sees one socket per canvas that machine has recorded as its own** rather
than for everything on its disk. The narrowing that made writes go to
the right home also stopped a two-home laptop opening every canvas
against both. The order of magnitude is unchanged — hundreds of
concurrently active collaborators before anything has to change, with a
vertical lever (4 vCPU) before an architectural one — but the number to
divide by is canvases-in-use, not people.

**The second ceiling, which is Firestore's.** A collection whose
document ids increase monotonically concentrates on one tablet —
Google's "500/50/5" rule — and tops out around **500 writes per second**
without ramping. Ours increase monotonically by construction and must:
the seq *is* the precondition, so sharding the key would trade the
guarantee for headroom we do not need. At one writer per canvas and
human-driven ops we are three orders of magnitude below it. Named
because it is the number that binds second, not because it binds.

**The growth path, chosen now so the schema can't warp later:** when
the ceiling is real, canvases **shard across instances** — a
home-assignment lease in Firestore, a thin router by canvas id — and
each canvas still has exactly one writer. Never multi-writer per
canvas; scaling multiplies homes, not writers. Every **canvas** in the
CloudStore schema is keyed per-canvas, so sharding canvases is a
router, not a data migration — but two things in it are deliberately
**home-scoped** and would not shard with them: the actor registry
(`meta/actors` plus the `actors/` oplog; `loadActors()` takes no canvas
id) and the whole desk. Both are one database behind whatever router
appears, which is why the conclusion survives — but the day somebody
shards on the strength of "everything is per-canvas" they will find a
shared registry, so it is written down here instead. Presence would
then need a cross-instance relay (Pub/Sub) — deferred until that day,
and only that part.

**WebSockets through the LB.** The backend timeout is set to an hour;
a socket that hits it drops and reconnects. That is not a mitigation —
the seq-cursor reconnect *is* the design (journey rule 4), and an
hourly reconnect walks the same path a lid-close does.

**Why min-instances is 1 in prod:** parked agents and presence are
held connections; scale-to-zero would hang up on every park. Dev runs
min-instances = 0 on purpose — every dev request cold-boots through
the crash-recovery path, which keeps the most important code path in
daily use.

## The browser replica, and the key that makes a retry safe

The `browsers` box says "web app + service worker", and as of phase 10 it
means it. A tab is a replica in the same sense a daemon is — the shared
reducer over a seq-numbered stream — and it now has the two things it was
missing: a **disk** (IndexedDB: the confirmed canvas, its `lastSeq`, and the
queue) and a **shell** that loads with no network. It reconnects with the
same gesture `HomeLink` uses, `?since=<lastSeq>`, which is journey rule 6
made physical. [projects/multiuser/offline-tab.md](projects/multiuser/offline-tab.md) is the
mechanism; two things about it belong on the map.

**The op pipeline gained an idempotency key, and it is the envelope id.**
`POST /api/ops` may carry `opId`; the engine looks for an entry with that id
in the canvas's live log before it applies or forwards anything, and hands
back the entry it already wrote rather than appending a second. A queue that
retries is at-least-once by construction — the tab posted, the connection
died before the answer came back — and this is what makes retrying safe.

Note what it is *not* protecting against, because the measurement is worth
keeping: the vocabulary was already duplicate-proof. Every op that creates
something carries a client-minted id and the reducer refuses the second one;
the rest are absolute-valued or refuse on the second pass. What the key buys
is that **a replay is not mistaken for a refusal** — which matters because a
client that rolls an optimistic change back on a refusal would otherwise be
lying about an item sitting in the canvas. Its horizon is compaction, and
past it a replay degrades to that older refusal, never to a duplicate.

**The service worker never caches `/api/*`, and that is a security line
rather than a policy preference.** A service worker cache is per-ORIGIN,
shared by every tab and persona in the profile; the blob route is
credentialed as of phase 9 (`Cache-Control: private`). A blob cached there
would be handed to a request the door would have refused, with the caching
layer never asking — the back gate phase 9 closed, reopened by an
optimization. `packages/web/test/shell.test.ts` drives the shipped worker
and asserts it.

## The desk on Firestore

The desk's ledgers are ordinary collections, innkeeper-private per the
two-ledger rule:

- `badges/{badgeId}` — `{secretHash, kind, createdAt, lastSeen,
  admissions: [{canvasId, provenance, at}],
  claims: [{actorId, boundAt, sessionKey?, canvasId?}],
  claimIds: [actorId], claimKeys: [sessionKey], admittedTo: [canvasId],
  attestations: [{attribute, verifiedVia, at}]}`. The badge secret is
  256-bit random and stored **hashed** — the desk keeps no secret it
  doesn't have to, so a leaked ledger leaks no bearer tokens. A claim is a
  **row, not an id**: it carries `boundAt` (the 30-minute
  claim-stands window `reincarnate` judges an `as` against) and the
  demoted `sessionKey` — which of this badge's claims a client means, an
  index the home never trusts. The three flat arrays are the same data
  denormalized, one per question the desk is actually asked, because each
  is an `array-contains` here and a whole-table scan everywhere else:
  `claimIds` answers "who claims this actor?" (global — ids never
  recycle), `claimKeys` answers "who holds this session key?" (the
  lost-badge recovery route), and `admittedTo` answers "whose rosters does
  this badge share?" — the admission scope mechanism 10 judges names
  against. Two rules the cloud desk lives or dies by, made structural in
  phase 4: **exactly one function writes a badge document**, and it
  derives all three arrays from the record on every call, so "did you
  remember to update `claimIds`?" is not a question anybody has to ask;
  and the reads that use them are **queries with no fallback** — never
  "if the query came back empty, scan the collection", because a
  fallback would make a badge whose arrays were never written answer
  correctly anyway, which is precisely the phase 3 failure wearing a
  helpful face. `touch()`'s debounce is likewise not an optimization
  here but a correctness requirement: `lastSeen` on every request is one
  write per request against a single document, straight into Firestore's
  ~1/second limit. The migration **shelf** belongs to no badge and so has
  no home in `badges/{badgeId}`; it is `meta/shelf`, one document keyed
  by sessionKey, read alongside the queries exactly as `FileDesk` reads
  it alongside its walk. On a FileStore home the desk is
  `~/.isocan/desk/` — `badges.json` snapshot over an append-only
  `badges.jsonl`; the claims half is logged and fsynced (a claim carries
  authorization, so one lost file must not cost somebody their own name),
  while `lastSeen` and `admissions` are not, because the address admits and
  a returning badge re-admits itself.
- `grants/{id}` — `{canvasId, subject, grantedBy, at}`, **plus `revokedAt`
  and `revokedBy`, added in phase 7**: revocation is a *tombstone*, not a
  delete. Provenance points at a grant id, so phase 9's sweep must be able
  to read the row it is expelling people from; a deleted row would leave
  admissions rooted in nothing. Re-granting the same subject writes a NEW
  row rather than clearing the tombstone, so "turn the link off and on
  again" is two rows and an honest history. `link` is the only subject the
  door can satisfy today — `email:` and `repo:` are refused at the API
  until phase 9 gives a badge attestations, because a row that admits
  nobody while a dialog claims an invitation is worse than a refusal.
- `spaces/{id}` — `{name, createdBy, canvasIds, at, deletedAt?}` (roles
  phase 4): a named set of canvases access is set on once. The set lives
  here and not on the canvas record, because the record replicates and a
  laptop has no use for the id of a space it cannot see. A grant's scope is
  `{canvasId}` or `{spaceId}`, and the door reads both; `holding` is the
  derived array `spaceOf` queries (`array-contains`), emptied on the
  tombstone so a deleted space is not in the index at all. Every query is
  single-field — `holding`, `createdBy`, and `spaceId`/`subject` on grants
  — so no composite index is needed.
- `groups/{id}` — `{name, createdBy, members, at, deletedAt?}` (roles
  phase 5): a named set of people access is given to once. `members` are
  normalized attributes (`email:…`, `repo:…`) and a grant may name the group
  as `group:<id>`; the door reads `members` on every test of such a row and
  copies it nowhere, so removing a member is one write followed by a sweep
  of every canvas the group's rows reach. Two single-field queries —
  `createdBy` and `members` (`array-contains`, for the spaces a member may
  see) — and the door's read is by id. The tombstone keeps its members.
- `registrations/{id}` — frozen delegation's record; the scoped launch
  token is KMS-wrapped at write and unwrapped only at fire time.
- `audit/` — append-only firing and admission ledger. The audit ledger
  is Firestore, not Cloud Logging: logs rotate, the ledger answers.
- `summaryStats/{canvasId}` — per-day Semantic Zoom call and word counts
  (private home accounting, never replicated).
- `parks/{canvasId}:{actorId}` — the durable park cursor's three watermarks
  (`cursor`, `delivered`, `rehanded`, `parkId`), persisted on `Desk` so a
  hosted container restart never loses a parked agent's cursor or re-delivers
  settled turns.
- `meta/migrations` — one-time home migration markers (`linkGrants: true`),
  recorded on `Desk` rather than in `/tmp/isocan` so cold starts do not
  re-scan every canvas.

**The third seam: `Workstation | null` (14 Oct 2026, lesson #120).** `Store`
and `Desk` separate replicated canvas state from a home's private ledgers,
and both exist on every daemon. Single-user machine state — `HomeLinks`
(`homes.json` and `identity.json` replica badges), local directories
(`dirs.json`), the person's API keys (`keys.json`), Google Drive OAuth
(`google.json`), and local model weights (`models/`) — belongs behind a third
seam, `Workstation` (`FileWorkstation` on a personal machine, `null` when
`ISOCAN_STORE=cloud` or `servesWorld: true`). A hosted home therefore has no
replica registry at all, writes no durable or tenant state to `ISOCAN_HOME`
(`/tmp/isocan`), refuses replica-only gestures (`POST /api/home/join`,
`project.create { home }` to another origin) with `409 not-a-replica`, and
both hosted and local daemons refuse self-links (`409 self-link`) across
every door (`join`, `create`, `teleport`).

**The canvas's public address is `/p/<id>`, and it has exactly one
definition.** This is the one URL in the product that strangers hand each
other, so it is on the map rather than left to a router: `packages/core/
src/address.ts` holds the prefix and the builders, both clients use them,
and a test greps every source file for a hand-built canvas URL and fails
the build on one. The journey and the desk design used to write `/c/…`
and nothing ever served it — an unmatched path returned the app shell with
a 200 and rendered a blank page, so a mistyped or doc-shaped link failed
invisibly. Settled 2026-08-23: keep `/p/`, correct the docs, and give the
app a catch-all that says the canvas is not here.

Carriers are as the desk designed them — HTTP-only cookie at the one
origin, bearer token in the daemon's `auth` block — with the
`SameSite`-plus-Origin check enforced in the service (the LB passes
Origin through untouched).

## Attesters: Firebase Auth is the borrowed bench

Borrow, never mint — Firebase Auth is the attester bench, not an
account system isocan adopts. The web app runs its client flows
(magic-link email, Google, GitHub); the server verifies the resulting
ID token **once**, writes the attestation onto the caller's badge, and
the Firebase session is done mattering — the badge remains the only
credential isocan issues. Repo-read attestation rides the GitHub OAuth
token: one API check, one attestation row. If Firebase Auth were
swapped out tomorrow, the desk wouldn't notice — attestations name the
attribute, not the attester's vendor.

**Built in phase 9 stage 2, and it redrew one line of this map: whether a
home HAS an attester is configuration, not a property of the image.**

**Phase 13.5 redrew a second line: the home serves the attester's own
action path.** Identity Platform's sign-in mail was landing in spam — it
sends from `noreply@<gcp-project>.firebaseapp.com`, aligned to nothing
isocan owns. The fix is a custom sender domain at the provider, and the
provider moves the **From: address and the action-link domain together**:
whatever domain the mail claims to come from is the domain the link
points at, and that domain must answer `/__/auth/action`. So the daemon
answers it — a 302 that keeps only the path from `continueUrl` and
discards scheme, host, port and fragment, because `continueUrl` is chosen
by anyone holding the browser API key and honouring it would carry a live
`oobCode` off the origin. The alternative was a second origin on Firebase
Hosting, and it was refused: a sign-in link landing on a different
hostname than the product would put the badge cookie, the service worker
and the browser replica behind two doors. **A home's sender domain is
therefore a DNS fact about that home** — dev's is `dev.isocan.io`, with
SPF and two DKIM CNAMEs on that label — and it is one more thing an
operator provisions rather than something the image carries.
`ISOCAN_AUTH_PROJECT` and `ISOCAN_AUTH_API_KEY` are set on the Cloud Run
service (`infra/70-cloud-run.sh` looks the key up rather than storing it —
a browser key is not a secret, but a literal `AIza…` in a repository is a
secret-scanner alarm that teaches people to ignore alarms). A daemon with
neither has borrowed nothing: it refuses `email:` grants with a reason and
its web app shows no sign-in control. So the container that runs at
`dev.isocan.io` is byte-identical to the one on a laptop, and the browser
key reaches the page **from the home at run time** rather than through the
bundle — otherwise the bundle would be a per-home artifact and the
deployment-detail thesis would have its first exception. The ID token is
used once and dropped: no Firebase SDK ships in the page, because an SDK
holding a refresh token would be a second credential with its own
lifetime beside the badge.

`repo:` is **not** on this bench yet. It needs the OAuth *access* token
(Identity Platform hands that back only at sign-in) and an outbound call
to GitHub on a request path; it lands with Scene 6 in phase 11, and until
then the grant is refused rather than written.

## Blobs

One catch was seen during mapping (so it lives here, not in the
surprise log): **Cloud Run caps HTTP/1 request bodies at 32 MiB**, and
today's blob route accepts 512 MiB. So the hosted home splits the
upload path by size: small blobs go through the daemon exactly as
today; large ones ask the daemon first — which checks badge and
admission, then mints a short-lived **signed PUT URL** — upload
straight to GCS, and register the blob meta after. The big bytes never
transit the instance. `MAX_DIRECT_UPLOAD_BYTES` in `@isocan/core` is
the one number both clients branch on, set at 24 MiB for headroom under
the cap. Downloads stream through the daemon and **Range is honored**
— `Accept-Ranges` unconditionally, `206` with a `Content-Range`,
`416` for a range that starts past the end, and an unparseable header
treated as absent per RFC 9110; the backing takes the range, so a seek
in a video does not re-read the whole object from the bucket. Signed
GETs and CDN fronting are tuning levers when egress asks for them.
FileStore keeps the single simple path at any size — `beginUpload`
returns null there, which is how a client learns to just post the bytes
— so the split is CloudStore's, and the CLI and web uploader grow one
branch.

Two properties of that branch, stated rather than assumed. The ticket
is minted only when `blobmeta/{hash}` does not already exist, and it
signs `x-goog-if-generation-match: 0` into the request: **blob writes
are create-only for the same reason op writes are**, so a leaked ticket
cannot replace bytes an item already points at. And the daemon never
sees the bytes, so it takes the client's word for the hash — an
**accepted limit**, bounded to one canvas that the same admitted client
could have emptied anyway, and a read-back to re-hash would defeat the
entire point of the direct upload. What is *not* taken on faith is that
the object arrived: a register naming nothing is refused, and the size
comes from the object store rather than from the client.

## Presence, hooks, GC, backups

- **Presence** — in-memory in the hub, TTL as today. One instance
  means multi-machine liveness needs nothing new, which was the
  journey's bet all along.
- **Launch hooks** — outbound HTTPS from the service at fire time. The
  service account is scoped to exactly its own furniture: this
  project's Firestore, this bucket, this KMS key, named secrets —
  nothing else, so home compromise stays the innkeeper doc's honest
  worst case and not a lateral move into the rest of the cloud.
- **GC** — **the home collects itself, on a timer inside the process**
  (phase 13.7). Every canvas the store holds, swept **a minute after
  the daemon starts serving and every interval after that**
  (`ISOCAN_GC_INTERVAL_MS`, an hour by default), stopped with the
  daemon; plus `POST /api/gc` for anyone who wants to collect now,
  behind the door like every route — it sweeps exactly the canvases the
  calling badge is admitted to, which is the whole home at a local
  daemon and your own work at a hosted one. This line used to promise
  Cloud Scheduler with an OIDC service identity, and that was
  **refused, not deferred: the door admits badges, and Cloud Scheduler
  cannot hold one.** A Google identity token is a JWT; it runs through
  `parseBadgeToken`, parses as nothing, and the job arrives badge-less
  and is correctly refused. The two ways to give it a badge were a
  long-lived robot key in Secret Manager (the desk's posture is that a
  badge belongs to a person or a daemon, not to a cron) and teaching
  the door a second kind of carrier for maintenance routes — a new kind
  of caller admitted, for a chore. The timer needs neither, and it fits
  what GC actually is: garbage accrues only while a home is in use,
  which is exactly when the instance is alive, and a sweep that runs
  late reclaims the same bytes. `infra/91-scheduler-gc.sh` creates
  nothing, permanently, and says so. Like presence, this leans on
  exactly-one-instance: one home is one sweeper, and every sweep it
  runs is queued on the same writer queue as the canvas writes it is
  compacting behind.

  **The sweep after boot is there because the instance is the clock.**
  If a timer lives inside a process that scale-to-zero can reap, the
  sweep has to fit inside the instance's *life*, not merely inside its
  interval: `MIN_INSTANCES=0` plus an hourly first tick is a chore
  scheduled for a process that may be gone. A minute is late enough to
  stay out of the way of boot (migrations, snapshot loads, home links
  dialling) and early enough to fit the shortest life an instance has.

  **Two corrections to how that was first written here, both worth
  keeping.** It said the mechanism "would never have run in production
  once", which was reasoned from `70-cloud-run.sh`'s ~15-minute
  idle-reap comment without checking what else is provisioned:
  `92-uptime-check.sh` pings dev every 300s, so the instance never
  idles and does reach its hourly tick — measured 2026-08-25, a dev
  instance alive 63 minutes sweeping on its own. The boot sweep is
  still right (a home with no heartbeat has nothing else, and a laptop
  daemon is exactly that), but it was never the difference between
  running and never running here. And the thing that is *not* the
  obstacle, since it is the first thing anyone will suspect: CPU
  throttling. `70-cloud-run.sh` sets `--no-cpu-throttling`, so timers
  do run between requests.
- **Backups** — Firestore point-in-time recovery on, plus a scheduled
  export to the bucket. The export writes a **new timestamped folder
  per run**, never a fixed one, so the bucket holds many restore points
  and a bad export cannot land on top of a good one; a lifecycle rule
  sweeps whole exports by age. The bucket also keeps a soft-delete
  window under GC.

  **And a thick replica is NOT a backup, which this doc used to say the
  opposite of.** "The best backup remains a thick replica — sovereignty
  by replica is also disaster recovery" was written before replicas
  existed; phase 6 built them and measured what one actually holds. A
  replica holds the canvas **state**, live and exact. It does not hold
  the **history** — its oplog begins where it joined, because a joining
  replica can only present cursor 0. And it does not hold the **bytes**:
  blobs it did not itself upload are streamed from the home on demand
  and are not cached, so a second device shows every item and stores
  none of their files. Measured, not reasoned — a two-machine setup
  where the second machine's blob directory stayed empty across repeated
  reads of a file it displayed perfectly.

  So disaster recovery is Firestore PITR and the scheduled export, full
  stop. A replica is a live mirror, and calling it a backup would fail
  in the one direction that matters: it looks complete until the home is
  gone. **This lands on [phases.md](projects/multiuser/phases.md)'s phase 13 too** —
  re-homing is drawn as "a thick replica offers its store to a new home
  … hello, badge, offer, replay", and the store it would offer is
  missing exactly the two things a replay needs.

**A road drawn, and now closed.** A machine holds two replicas that cannot
see each other — the tab's and the daemon's — which only matters when there
is no network. [The local bridge](projects/multiuser/local-bridge.md) drew the
alternative: the tab reaching its local daemon through a same-origin bridge
frame, so a person and their agent share one replica and one queue. **Retired
2026-08-30**, because the half that justified it is false: an agent works by
reaching a model, so an agent with no network is not an agent whose writes are
refused, it is an agent that is not running. The second replica is being
removed instead of bridged — the CLI speaks to the canvas's home directly when
the canvas lives elsewhere — so the browser replica above is the only answer
and does not need a fallback story.

One line of that design changed under phase 10.3, and it stays on the map
even though the bridge will not be built: it is the rule for anything that
ever frames the daemon, which has no framing policy at all today. The two
locks — `Content-Security-Policy:
frame-ancestors` on the bridge document, and the `event.origin` check on
every `postMessage` — were drawn deriving from "the home this daemon
answers to", a whole-daemon value that no longer exists. They derive from
**the home of the canvas the framing page is showing**, and the route
that answers that is `GET /api/homes` (`{birth, canvases, links}`, one
round trip). A daemon that is the home of the canvas in the frame is
being framed by its own origin and locks to it; a daemon replicating that
canvas locks to the home that serves it; and the same daemon can be both
at once for two different tabs, which is exactly why the value cannot be
read off the machine.

## Distance to the map

What the code does not have yet — an inventory, not a sequence (the
sequence is [phases.md](projects/multiuser/phases.md)).

**Every bullet here is a claim that something is absent, and an absence is the
one kind of statement that goes stale without anything failing.** This list
said the Share dialog and the grant routes were unbuilt for the three weeks
after phase 14 built them, and nothing could tell — which is the same shape the
roadmap exists to end for a document's status. So each bullet now says how it
would be checked, and `test/architecture.test.ts` checks the two that can be:
if somebody builds them and forgets this list, the suite says so.

- **`registrations/{id}`** — the frozen delegation's record, and the scoped
  launch token that goes with it. *(The Share dialog, the grant routes and the
  dispatch path were on this line until 6 Sep 2026 and are all built:
  `ShareDialog.tsx`, `GET`/`POST`/`DELETE /api/projects/:id/grants`, and
  agents-on-demand phase 4's summoning, walked by `dispatch.test.ts`.)*
- **Blobs offline.** Phase 10 gave the browser a cached shell, a durable
  replica and a queue, and cut exactly one thing: adding a FILE with no
  network. Queueing bytes is a second durable store with its own quota
  and eviction story, and the `item.add` riding on it would name a
  `blobHash` that exists nowhere until the upload lands. It fails
  legibly instead, which is the only part that could not be deferred.
  See [projects/multiuser/offline-tab.md](projects/multiuser/offline-tab.md).
- The **clients'** half of the large-blob upload: the daemon serves the
  ticket and the register route, and neither the CLI nor the web
  uploader branches on `MAX_DIRECT_UPLOAD_BYTES` yet. *(Checked: no client
  package mentions that constant.)* The intent is
  still "add this file", so it is a transport branch and not a verb —
  and when it lands, `agent-guide.md`'s advice to `POST …/blobs`
  directly needs the size caveat beside it.
- One assertion in the signed-URL branch, named rather than assumed:
  that GCS accepts a signature the service mints, that it honors
  `x-goog-if-generation-match: 0` inside a signed request, and that a
  Cloud Run service account — which has no private key — can sign at
  all. See Phase 5's Work.

## Any innkeeper, still true

The image builds from the public repo; FileStore is the default
backing; CloudStore is switched on by configuration — `ISOCAN_STORE=cloud`
and friends, read from the environment, because that is how Cloud Run
passes it and because a `--store` flag would be a surface an agent could
reach for and misuse. Google Cloud imports live in the CloudStore
adapter and the KMS wrap and **nowhere else** — core and the protocol
never learn the vendor exists.

As of phase 4 that is a **package boundary rather than a convention**:
`@google-cloud/*` are dependencies of `packages/cloudstore` and of
nothing else, `daemon.ts` reaches that package by dynamic import inside
the one branch that picks a backing, and `test/packaging.test.ts`
asserts both halves. The measurement that decided it: those two
libraries are 156 packages and ~43 MiB, and
`npm i -g github:google-labs-code/isocan#release` resolves the ROOT manifest
only — so an installed CLI stays at 81 packages and 18.6 MiB, and could
not resolve the specifier even if something asked for it.

**Phase 10.3 turned that commitment from permitted into physical.** It
was always true that a team could run its own home; it was true one
machine at a time, because a daemon answered to exactly one address and
pointing it at a second home demoted every canvas on the disk. The home
is now a property of the **canvas** — a row per canvas in
`~/.isocan/homes.json` — so one laptop holds work at two innkeepers and
work of its own simultaneously, and moving one canvas to a different home
does not conscript the others. "Which innkeeper" stopped being a setting
on the machine, which is what a commitment to *any* innkeeper has to mean
in practice for somebody who works for two teams.

The litmus test, to be kept passing: `isocan serve` on a rented VM with
a disk is a complete home. A feature that only works on the GCP home has
broken commitment 2, whatever else it does.

## Cost, order of magnitude

Prod is dominated by the always-on instance: roughly $50/mo for
1 vCPU / 1 GiB with CPU always allocated, plus ~$20/mo for the load
balancer. Firestore, GCS, KMS, and Firebase Auth are cents at journey
scale. Dev scales to zero and rounds to nothing. Call it **under
$100/mo** for both environments until the ceiling section becomes
relevant — at which point the bill and the architecture change
together, which is the honest coupling.

## When this doc changes

When reality produces something this map didn't see, the map changes
**and** the reason is recorded as a dated finding on the phase that
surfaced it, in [phases.md](projects/multiuser/phases.md). Things seen during mapping
(the 32 MiB blob cap, deploy overlap) are in the map above, not there
— the findings are only for what the map missed.


### Shared document attention

Markdown/plain-text selections travel as optional `textSelection` presence,
not operations: item/version/blob identity, `markdown-hast-v1` code-point
range, rendering flavor and a 15-second expiry independent of session beats.
The web captures only saved, entered documents. The CLI's `session select`
uses core's lazy `@isocan/core/markdown` projection, tested against the actual
renderer (including React's table-whitespace removal). Receivers resolve local
DOM ranges; CSS Custom Highlights never replace native selection. Older
browsers retain the named attention status and explicit Show selection action.
Version changes clear the highlight instead of guessing at another sentence.


### Module workspaces

The web and CLI module lists are the only host imports of a module. Anatomy
adds no graph daemon: project records, concepts and checkpoints are ordinary
versioned JSON items; membership and relationships are namespaced properties.
Its CLI and React views use the same graph adapter and operation builders.

`WebModule.workspaces` composes chrome around the host's native viewport at
an existing module route. `ModuleWorkspace` owns capability, selection,
navigation, history shortcuts, lazy/error boundaries and measured stage bounds.
A fixed viewport clipped to the measured slot keeps screen-coordinate drag
math unchanged. `WorkspaceHost` promotes authenticated blob reads and native
selection/focus/navigation; modules still import no web stores. The API and
proposed declaration live in `core/modules.ts`; the full contract is in
[the module authoring guide](projects/modules/authoring.md).

A workspace can supply a project-specific menu and right-rail entry from the
canvas record's properties. Anatomy uses `anatomy.analysis` and
`anatomy.repository`; requesting a repository read posts an ordinary `/anatomy`
Chat message for an agent. Workspace-scoped activation routes native card
double-clicks and underlay links without putting module semantics in ItemView.


Anatomy’s fluid exploration adds a workspace-local presentation store in the
web host. Modules provide target bounds and semantic detail over native IDs;
React consumers and imperative gestures read the same interpolated frame.
Canonical geometry remains in the daemon’s replica. The host maps item-anchored
comments between saved and displayed coordinates, while unscoped presence is
not projected across different local layouts. Module API 0.2.2 also makes local
view state addressable through host navigation. See the [workspace contract](projects/modules/authoring.md).

`item.edit` is a conditional body-and-metadata replacement. The reducer checks
the version originally read and optional title/property preconditions before
changing either field. Anatomy’s form and guarded CLI drafts use it; undo and
redo restore body and metadata together. An older daemon rejects the new op
rather than silently dropping a precondition it does not understand.
