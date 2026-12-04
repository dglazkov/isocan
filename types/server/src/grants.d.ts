/**
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
import { type ActorJoins, type ActorKinds } from "../../core/src/index.js";
import type { Capability, Grant, Group, Space } from "../../core/src/index.js";
import type { Admission, BadgeRecord, Desk, Provenance } from "./desk.js";
/**
 * The door's test over the desk's grant rows (identity desk, mechanisms 3 + 2).
 *
 * One file, so the HTTP hook and the WS upgrade ask the SAME question. Phase 3
 * left two marked policy lines waiting for this — `admit()` in `http.ts` and
 * `admitted()` in `ws.ts` — and the only way those two stay one policy is if
 * neither of them contains the policy.
 *
 * The design's flowchart, in order:
 *
 *   already admitted → creating the canvas (bootstrap) → a valid pass
 *   (phase 8) → an attestation satisfies a grant → refused
 *
 * Everything above is a call site's business except the last two, which are
 * here. The pass branch turned out not to be a branch at all: phase 8 spends a
 * pass at its own route, which writes the admission itself, so by the time a
 * pass-enrolled badge asks for anything it is answered by the first test.
 * `http.ts`'s `admit` carries that argument where somebody would look for it.
 */
/**
 * The door said no, and the badge is perfectly good.
 *
 * Deliberately NOT a 401: a caller told "bad badge" throws its credential
 * away and goes back to the door, and a caller that is simply not admitted
 * here would do that forever, minting a fresh badge per refusal and getting
 * nowhere. 403 with a code of its own is the answer a Share dialog can turn
 * into "ask for the link", and it is the shape `OplogFencedError` already
 * established in `http.ts`'s error handler: a refusal a client must not
 * blindly retry earns its own code.
 */
export declare class NotAdmittedError extends Error {
    readonly canvasId: string;
    readonly reason?: string | undefined;
    readonly code = "not-admitted";
    /**
     * `withdrawn` when this badge HAD been inside and a sweep put it out
     * (roles design, "Reaching an open socket"): the same code, because an
     * expelled badge is a badge that is not admitted, and a different
     * sentence, because the person was in and the difference is the whole
     * message. Absent for a badge that was never admitted.
     */
    constructor(canvasId: string, reason?: string | undefined);
}
/**
 * The grant that lets this badge in, or null.
 *
 * **All three subjects are checkable here, since phase 9.** `link` is
 * satisfied by presenting the address — a fact about the REQUEST, which is
 * why it is answered here and not in core — and `email:` / `repo:` are
 * satisfied by an ATTESTATION on the badge, a fact about the HOLDER, which is
 * `attestationSatisfying`'s question and belongs in core beside the subject
 * type it compares against.
 *
 * The badge was a parameter from phase 7 precisely so that this branch could
 * land here and nowhere else; the phase-7 comment said so, and it is what
 * kept the check from ending up in `http.ts` and `ws.ts` as two copies.
 *
 * **The order matters and it is not alphabetical.** Oldest first, so a
 * canvas's standing link grant is the row named in provenance when several
 * would do — the row a person recognizes when they later ask why somebody is
 * here. That ordering has a second consequence phase 9 makes real: a badge
 * that could enter by EITHER the link or her own email grant is rooted at the
 * link, so revoking the link sweeps her — and the sweep then re-runs this
 * function, finds the email grant, and RE-ROOTS her instead of expelling her.
 * Which is the design's whole sentence about not expelling the people who
 * were invited by name, arriving as a consequence of two lines rather than as
 * a special case.
 *
 * **Since #88, capability outranks age**, and since the roles ladder the
 * comparator is the ladder itself: rows sort by rung, highest first, and by
 * age within a rung. An edit grant beats a view grant however young it is,
 * because "which row let you in" also decides what you may do — a person
 * invited by name to edit, entering a canvas whose link can only view, must
 * be rooted at her invitation and not at the link that would demote her.
 * Among grants of one rung the old ordering stands unchanged, which is every
 * canvas that predates the field.
 *
 * **The creator's floor** (roles design, "Who holds what"). The creator holds
 * `own` and cannot lose it, and that is not a row: it is `project.createdBy`
 * checked against the badge's claims, exactly as `heldRung` reads it.
 * It is applied HERE, at the door, and not only on owner routes, because
 * journey 1 step 2 says the creator stays when the link is turned off —
 * and until this the revoker of a link was expelled with everyone else who
 * came in on it, if their browser happened to enter by the link. Asked only
 * when no row answers, so its cost (one `claimsOf` read) stays off the
 * common path. A badge admitted by the floor is admitted with
 * `{root: "created"}`, the provenance the sweep already keeps without a door
 * test. `creator` is the canvas's `createdBy.id`; callers that do not hold
 * the snapshot pass null and get rows only.
 *
 * **The order, since roles phase 3:** gather the live rows; if a live BAR
 * names the badge, no row admits; otherwise the rows sorted by rung then
 * age, first match wins; then, only if a bar matched or no row did, the
 * floor. So a barred person is refused however they were invited, and the
 * creator is admitted however they were barred.
 */
export interface DoorAnswer {
    /** The row that admits, or null when the creator's floor did. */
    grant: Grant | null;
    /** What the admission is written with: the row, or `created`. */
    provenance: Provenance;
    /** The rung the admission holds. */
    capability: Capability;
}
/**
 * **Where the door reads the space from** — the desk, unless a caller that
 * runs many door tests at once hands it something memoized. The wide canvas
 * list (`GET /api/projects`) runs one test per canvas the badge has not been
 * in, and pays `spacesFor(badge)` once plus one `grantsForSpace` per visible
 * space through this, rather than one `spaceOf` per canvas (roles design,
 * "The door reads both").
 */
interface DoorLookup {
    spaceOf(canvasId: string): Promise<Space | null>;
    grantsForSpace(spaceId: string): Promise<Grant[]>;
    /** The group behind a `group:` row (roles phase 5) — one document read per
     * group row per door test, memoized by the test itself. */
    group(groupId: string): Promise<Group | null>;
}
/** Optional registry state passed to the door and sweep so legacy agent-owned canvases resolve to their person owner. */
export interface CreatorOwnership {
    joined?: ActorJoins | undefined;
    kinds?: ActorKinds | undefined;
}
export declare function admittingGrant(desk: Desk, canvasId: string, badge: BadgeRecord, creator?: string | null, via?: DoorLookup, 
/** Discovery has no presented address, so a link cannot answer it. Bars,
 * named grants and creator floors are still judged by the same door. */
scope?: "entry" | "discovery", ownership?: CreatorOwnership): Promise<DoorAnswer | null>;
/** The refusal when somebody below `own` tries to change who may enter a
 *  canvas — inviting, revoking, the link, its rung. Its own code, so a client
 *  can say the useful sentence rather than "no". */
export declare const NOT_OWNER = "not-owner";
/**
 * The refusal's sentence: the remedy, which is a person (roles design, "What
 * only an owner may do"). `owner` is the creator's name resolved the way the
 * Share dialog resolves `createdBy` — through the registry, so a rename
 * reaches it.
 */
export declare function notOwnerMessage(owner: string): string;
/**
 * The rung an admission holds, read off the admission.
 *
 * `created` is the creator's floor and reads as `own` whatever the field
 * says: a bootstrap admission (`project.create`) stores no rung and a floor
 * admission stores `own`, and both are the creator (roles phase 1's finding).
 * Every other root reads its field, absent meaning edit. This is what a
 * pass-derived admission adopts from its minter, at mint and at every sweep —
 * "agents hold what their person holds".
 */
export declare function rungOfAdmission(admission: Admission): Capability;
/**
 * **Is this admission still one — asked at the door, per request** (operator
 * phase 2).
 *
 * Every admission in this system was live until somebody revoked it, and the
 * door's whole test is `canvasId ∈ admissions` (`admit` in `http.ts`, and its
 * second spelling in `ws.ts`). The operator's look is the first that ends on
 * its own, so this is the first question that has to be asked about one — and
 * it is asked HERE, beside `capabilityIn`, so that the two copies of the door
 * ask the same one. Two spellings of a policy is two policies.
 *
 * A root with no expiry answers true forever, which is what every admission
 * written before this meant and what every ordinary one still means.
 *
 * **An expired look is not a special refusal.** It falls out of the set, the
 * door runs its ordinary test, finds no grant, and refuses exactly as it
 * refuses a stranger — journey 2 step 3: *reloading the tab shows the refusal
 * any stranger gets*. A dedicated "your look has ended" would be the home
 * telling a person on the other side of the address that somebody had been
 * looking.
 */
export declare function liveAdmission(admission: Admission, nowMs?: number): boolean;
/** Ordinary arrival keeps a live admission. A redeemed pass may replace a
 * weaker one, under the backing's mutation lock; equal/stronger standing and
 * an active operator look keep their provenance and capability. */
export declare function keepsAdmission(existing: Admission | undefined, provenance: Provenance, capability?: Capability): boolean;
/** The admission this badge holds here and may still use, or undefined. One
 * spelling of "look it up", so nothing finds an expired one by accident. */
export declare function admissionIn(badge: BadgeRecord, canvasId: string, nowMs?: number): Admission | undefined;
/**
 * **What this badge holds HERE, for a route that asks `own`** (roles design,
 * "Who holds what"): the admission's rung, raised to `own` if the badge
 * claims the creator.
 *
 * Raised by CLAIMS and not by the stored rung, because the creator's own
 * admission is not a reliable record of the floor: a bootstrap admission
 * stores no rung at all, and only a floor admission written by the door
 * stores `own`. Ownership is `project.createdBy`, which every canvas has
 * carried since the first one, checked against who this badge may speak as —
 * a person is not a badge; the canvas may have been made from a terminal and
 * the Share dialog opened in a browser, which is exactly the shape that once
 * produced a report.
 *
 * `asActor` narrows the question to one person (`CreateGrantRequest.actorId`):
 * a badge that claims several — a browser with two personas, a daemon
 * relaying a whole machine — is raised only if THAT actor is the creator. The
 * caller has already checked the actor is among the badge's claims
 * (`engine.requireActor`); this reads the claims once more only to apply the
 * floor. One `claimsOf` read, only on routes that ask for `own`. This is what
 * `ownsThisCanvas` was, with a wider answer.
 */
export declare function heldRung(desk: Desk, project: {
    id: string;
    createdBy: {
        id: string;
    };
}, badge: BadgeRecord, asActor?: string | null, 
/**
 * The home's `actor.join` map, so the floor recognises a creator who has
 * since been folded into somebody else (multi-identity phase 5).
 *
 * Without it this function asks `asActor === owner` on RAW ids, and a
 * person who folded two identities is refused `own` on canvases their
 * folded actor made — even on the very badge that performed the fold,
 * because `asActor` is by then the survivor and `createdBy` is not. The
 * claims check alone would have passed; the narrowing is what bites.
 *
 * Optional, and omitting it is the behaviour this had before: a home that
 * has never seen a join has an empty map and an unchanged answer.
 */
joined?: ActorJoins, kinds?: ActorKinds): Promise<Capability>;
/**
 * **What this badge holds over a SPACE** (roles phase 4), for the space
 * routes: the highest rung from the live rows on the space that its
 * attestations satisfy, raised to `own` if it claims the space's creator;
 * null when nothing admits it, or a bar names it — in which case the space
 * is not one it may see, and the route answers as if there were none.
 *
 * A space has no link row, so every row is answered by attestation, and the
 * admission is not consulted because a space is not entered: it is a fact
 * about a set of canvases, and a badge holds standing on it directly.
 */
export declare function heldRungOnSpace(desk: Desk, space: Space, badge: BadgeRecord, asActor?: string | null): Promise<Capability | null>;
/**
 * A write met an admission below `edit` (#88, widened by the roles ladder to
 * `read`). 403 with its own code, for `NotAdmittedError`'s reason moved one
 * notch: this caller is badged AND admitted, so neither "go to the door" nor
 * "ask for the link" helps — the remedy is to be shared with for editing,
 * and only a distinguishable refusal lets a client say that.
 *
 * The code did not change when `read` arrived; the message did. Old clients
 * branch on the code and keep working.
 */
export declare class ViewOnlyError extends Error {
    readonly canvasId: string;
    readonly code = "view-only";
    /** `owner` names the remedy — *ask Priya, who owns it* — when the caller
     * could resolve the creator cheaply (roles journey 1 step 5); the hook's
     * refusal without a snapshot says "whoever shared it". */
    constructor(canvasId: string, owner?: string);
}
/**
 * What this badge's admission lets it do HERE, or null when it holds none.
 *
 * Read off the admission and never off the grants: the door test
 * short-circuits on `canvasId ∈ admissions`, so the admission is the record
 * that is actually consulted per request — which is exactly why the door
 * copies the capability onto it. Absent means edit, as everywhere.
 */
export declare function capabilityIn(badge: BadgeRecord, canvasId: string): Capability | null;
/**
 * The held capability, RE-ASKED when it is below `edit` — the upgrade path.
 *
 * An admitted badge is answered by its admission and the grants are never
 * consulted again, which is right for an editor and a trap for a viewer or a
 * reader: prove your email after entering by a view link and the invitation
 * that names you would never take effect, because the door stopped asking.
 * So an admission below `edit` re-runs the door test on every ask, and when
 * the door now gives a DIFFERENT rung the badge is re-rooted there — up to
 * whatever the door gives (an invitation at `read` raises a viewer to the
 * canvas; one at `edit` raises them to editing), the same motion the sweep
 * makes for a grant that changed. This exists for the one case the sweep
 * cannot see: a badge that changed, not a grant that changed. Costs one desk
 * read per request, for viewers and readers only; editors and owners stay
 * on the short-circuit.
 *
 * The in-memory record is updated too, so the rest of THIS request sees what
 * the desk now says.
 */
export declare function heldCapability(desk: Desk, canvasId: string, badge: BadgeRecord, creator?: string | null, ownership?: CreatorOwnership): Promise<Capability | null>;
/**
 * The standing link grant a canvas is born with — "the status quo demoted to
 * data".
 *
 * Every canvas gets one at creation, so that "the address is the secret"
 * stops being a regime and becomes one revocable row. Written only when the
 * canvas has NO grant rows at all: a revoked link is a tombstone (see
 * `Grant.revokedAt`), and an "ensure" that looked only for a live link row
 * would helpfully turn the link back on every time the canvas was touched.
 *
 * Returns the row it wrote, or null when the canvas already had one.
 */
export declare function ensureLinkGrant(desk: Desk, canvasId: string, grantedBy: string): Promise<Grant | null>;
/**
 * The same standing grant, written by a REPLICA for a canvas that arrived
 * from its home.
 *
 * A grant is desk state, and the two-ledger rule means it does not travel: the
 * home's row is the authority over who may enter the canvas AT THE HOME, and
 * this row is a different sentence in a different ledger — who on THIS
 * machine may reach the local copy. Today that is "anyone this daemon serves",
 * which is exactly what a local daemon has always been ("a daemon that only
 * listens to one machine's people and agents"), and mechanism 5's line about
 * localhost trust standing within a machine.
 *
 * It is written rather than assumed for the reason `desk.ts` gives about
 * fallbacks: "a replica has no grants, so let everyone in" would be a second
 * door policy, living in a branch, silently disagreeing with the first.
 *
 * What it does NOT do is inherit revocation. Turning the link off at the home
 * stops new badges getting in there and, from phase 9, sweeps the ones that
 * did; it does not reach into a laptop's own ledger. What actually stops that
 * laptop is that its daemon's badge is expelled at the home and replication
 * stops — the local copy goes stale rather than staying live, which is the
 * same thing a stolen laptop's copy does and is phase 9's problem to state.
 */
export declare function ensureHomeLinkGrant(desk: Desk, canvasId: string): Promise<Grant | null>;
export {};
