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

import { zoomFade, type CanvasTheme, type ThemeAnchor } from "@isocan/core";
import { useViewportStore } from "../../stores/viewportStore.ts";
import "./meadow.css";
import "./night.css";
import "./snow.css";
import "./aurora.css";
import "./pond.css";
import "./zen.css";
import "./stitch.css";

/**
 * **A ground somebody painted** (#195, art delivered 8 Sep 2026).
 *
 * > "I have new tiles for the backgrounds… Can you bring them into the
 * > system?"
 *
 * One component for every painted ground, where there were two hand-written
 * ones and two grounds that could not exist at all. `docs/theme-art-prompts.md`
 * promised this exact shape a fortnight ago — *"the grounds ship procedurally
 * generated today; that was a deliberate stopgap, and the switch was built to
 * take a painted tile without rework, so anything produced from these is a
 * drop-in replacement, not a migration"* — and this is the drop-in. `Ocean.tsx`
 * and `Mountains.tsx` are gone; so, since 9 Oct 2026, is `Galaxy.tsx` (Orbit, a
 * living ground, draws space now; the painted space tile #195 was offered had
 * a seam, so Galaxy's still is rendered from Orbit's own shader instead).
 *
 * ## It aligns exactly the way the starfield does
 *
 * `background-size` multiplied by the scale, `background-position` offset by
 * the pan — so the ground pans and zooms WITH the items and a field stays
 * under whatever is standing in it. The alignment is the starfield's, deliberately:
 * one arithmetic for every world-space ground, so a painted one and a
 * generated one cannot drift into two ideas of where the world is.
 *
 * ## It does not fade, and that is the difference from a generated ground
 *
 * The starfield fades out below half zoom because its tiles are hundreds of
 * world units and turn into a woven texture when you stand back. A painted
 * tile is thousands of units across and holds a PICTURE — fields, ridges,
 * swells — which is exactly what a person zoomed out to see the shape of.
 * Fading it would remove the map at the zoom where a map is most useful.
 *
 * ## Bytes, and why they are not in the bundle
 *
 * Each tile is a file in `public/grounds/`, fetched by URL when a canvas
 * wears that ground and never otherwise — so the entry chunk `bundle-bytes`
 * bounds is untouched, and a canvas on the dot grid downloads none of them.
 * They are 1024² JPEGs at quality 82: 139KB to 663KB, down from the 118KB–5.3MB
 * originals. The heavy ones were 2048² and resampling to 1024 was measured
 * not to widen a single seam (edge gaps identical, 1–3 of 255), which is the
 * only thing a resample could have cost here.
 */

/** Which grounds have a picture, and how much world it covers. The picture
 *  is `/grounds/<id>.jpg`: every row once spelled its id out a second time as
 *  `file`, which was entry bytes saying nothing (10 Oct 2026).
 *
 *  `world` is the side of one tile in canvas units, and it is a composition
 *  decision per picture rather than one number: it sets both how big the
 *  subject reads against an item and how often the tile repeats on a screen.
 *  Mountains is the largest because it is the one tile with a RECOGNISABLE
 *  landmark — a radial massif that the eye finds the second it appears twice —
 *  so its tile is sized to put the repeat off the edge of a working viewport.
 *  Desert is the smallest because sand ripples are grain: a repeat nobody can
 *  pick out of a uniform field costs nothing. */
export const PAINTED: Partial<Record<CanvasTheme, { world: number; pinned?: true; fade?: true }>> = {
  ocean: { world: 1400 },
  mountains: { world: 2200 },
  farm: { world: 1600 },
  desert: { world: 900 },
  /* Meadow's STILL frame (living grounds): the field at rest, rendered from
     its own shader with a lattice that repeats every 896 units, so the still
     tiles as seamlessly as the living field it stands in for. Drawn here under
     reduced motion; `LivingGround` hands it over when WebGL2 is missing,
     a shader fails, or the context is lost twice. */
  meadow: { world: 896 },
  /* Night's STILL frame: the whole scene at rest — sky, the town's lights,
     the dark field — rendered from `night.ts` at 1600×1000. Its sky and
     horizon live in screen space, so it cannot tile as a world ground: it is
     `pinned`, covering the window, and `world` is only the width it was
     rendered at. */
  night: { world: 1600, pinned: true },
  /* Snow's STILL frame (phase 4): the fresh field at rest, rendered from
     `snow.ts`, whose hashes wrap every 1024 units (its `TILE`), so it tiles
     like Meadow's. */
  snow: { world: 1024 },
  /* Aurora's STILL frame: the whole scene at rest, rendered from `aurora.ts`
     at 1600×1000. Its sky and ridge are screen space, so it is `pinned`, as
     Night's is. */
  aurora: { world: 1600, pinned: true },
  /* Pond's and the Zen garden's STILL frames (phase 4): the water flat and
     the sand unraked, rendered from `pond.ts` and `zen.ts`, whose hashes and
     waves wrap every 1024 units (their `TILE`), so they tile like Meadow's. */
  pond: { world: 1024 },
  zen: { world: 1024 },
  /* Galaxy's STILL frame (living grounds phase 3): Orbit at rest, rendered
     from `orbit.ts` with every hash wrapping at 2048 units (its `TILE`). It
     replaced the CSS starfield as what reduced motion sees, and keeps that
     starfield's one zoom rule: stars and clouds fade out between half zoom
     and a tenth (`fade`) over the plain space colour, because a sky tiled at
     a tenth is a texture competing with the map you zoomed out for. */
  galaxy: { world: 2048, fade: true },
};

export function PaintedGround({ theme, anchor }: { theme: CanvasTheme; anchor: ThemeAnchor }) {
  const scale = useViewportStore((s) => s.viewport.scale);
  const tx = useViewportStore((s) => s.viewport.tx);
  const ty = useViewportStore((s) => s.viewport.ty);
  /**
   * Pinned to the window: the picture does not move and does not scale, so
   * items travel across it. A third of the world size, matching what the
   * starfield does for the same reason — a pinned ground's density cannot
   * depend on a zoom it is not in, so it needs a size of its own.
   */
  const pinned = anchor === "window";
  if (theme === "stitch") {
    const step = pinned ? 24 : Math.max(8, 24 * scale);
    return (
      <div
        className="canvas-theme canvas-theme-stitch"
        style={{
          backgroundSize: `${step}px ${step}px`,
          backgroundPosition: pinned ? "0 0" : `${tx}px ${ty}px`,
        }}
      />
    );
  }
  const art = PAINTED[theme];
  if (art === undefined) return null;

  const side = pinned ? art.world / 3 : art.world * scale;
  const cover = art.pinned === true;
  if (art.fade) {
    // The picture fades with zoom; the ground colour under it does not.
    const fade = pinned ? 1 : zoomFade(scale, 0.1, 0.5);
    return (
      <div className={`canvas-theme canvas-theme-${theme}`}>
        <div
          className={`canvas-theme canvas-theme-painted canvas-theme-${theme}-still`}
          style={
            {
              "--tile": `url(/grounds/${theme}.jpg)`,
              "--tile-size": `${side}px ${side}px`,
              "--tile-pos": pinned ? "0 0" : `${tx}px ${ty}px`,
              opacity: fade,
            } as React.CSSProperties
          }
        />
      </div>
    );
  }
  return (
    <div
      className={`canvas-theme canvas-theme-painted canvas-theme-${theme}`}
      style={
        {
          "--tile": `url(/grounds/${theme}.jpg)`,
          "--tile-size": cover ? "cover" : `${side}px ${side}px`,
          "--tile-pos": cover ? "center" : pinned ? "0 0" : `${tx}px ${ty}px`,
        } as React.CSSProperties
      }
    />
  );
}
