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

import { markdownResource, markdownTargetOffCanvas, itemPath } from "@isocan/core";
import { isAgentAuthoredItem } from "@isocan/core/careful";
import { useCanvasStore } from "../stores/canvasStore.ts";
import { blobUrl } from "./api.ts";
import { Link, useLocation } from "react-router-dom";
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ComponentProps } from "react";
import type { Root, RootContent } from "hast";
import { TextAttentionView } from "./TextAttentionView.tsx";
import type { AttentionDocument } from "./TextAttentionView.tsx";
import ReactMarkdown, { defaultUrlTransform, type Components, type ExtraProps } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import type { PluggableList } from "unified";
import { cachedParse } from "./markdown-parse.ts";

/**
 * URL transform that permits image data URIs (data:image/...) in src attributes,
 * falling back to ReactMarkdown's default secure sanitizer for all other URLs.
 */
function safeUrlTransform(url: string, key: string): string {
  if (key === "src" && /^data:image\/(png|jpe?g|gif|webp|svg\+xml|avif|bmp|ico);base64,/i.test(url)) {
    return url;
  }
  return defaultUrlTransform(url);
}

// After remark-parse, which every processor react-markdown builds starts with.
const PLUGINS: PluggableList = [remarkGfm, cachedParse];
const BREAKS_PLUGINS: PluggableList = [remarkGfm, remarkBreaks, cachedParse];

/** Route-aware scrolling is only mounted for saved documents. Plain Markdown
 * (including static rendering of comments) does not require a router. */
function FragmentScroll({ active, prefix, source }: { active: boolean; prefix: string; source: string }) {
  const location = useLocation();
  useEffect(() => {
    if (!active || !location.hash) return;
    let fragment: string;
    try { fragment = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = document.getElementById(`${prefix}-${fragment}`);
    const scroller = target?.closest<HTMLElement>(".md-view");
    if (target && scroller) scroller.scrollTop += (target.getBoundingClientRect().top - scroller.getBoundingClientRect().top) / (scroller.getBoundingClientRect().height / scroller.offsetHeight) - (parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0);
  }, [location.hash, active, source, prefix]);
  return null;
}

/**
 * **One link renderer and one image renderer, for every note** (cleanup RP-4,
 * 27 Sep 2026).
 *
 * They were arrow functions in `components={{ … }}`, made inside the render —
 * so each render handed react-markdown two new component TYPES, and React
 * unmounted every link and image in the note and mounted fresh ones. A note
 * that follows the canvas renders on every op, so a link lost its focus and a
 * selection inside it as often as anybody moved anything. Now they are made
 * once, here, and read what they resolve against from the note they are in;
 * a re-render updates them in place.
 */
interface Resolver {
  resolve: (url: string) => ReturnType<typeof markdownResource> | null;
  canvasId: string | null;
  prefix: string;
  careful: boolean;
}
const ResolveIn = createContext<Resolver>({ resolve: () => null, canvasId: null, prefix: "", careful: false });

function MarkdownImage({ node: _node, ...props }: ComponentProps<"img"> & ExtraProps) {
  const { resolve, canvasId, careful } = useContext(ResolveIn);
  if (!props.src || props.src.startsWith("data:")) return <img {...props} />;
  const resource = resolve(props.src);
  if (!resource || resource.kind === "external") {
    if (careful && /^https?:\/\//i.test(props.src)) {
      return (
        <a
          href={props.src}
          target="_blank"
          rel="noopener noreferrer"
          className="markdown-external-image-link"
          title="External image suppressed in careful mode — click to open"
        >
          {props.alt ? `[Image: ${props.alt}]` : `[External image: ${props.src}]`}
        </a>
      );
    }
    return <img {...props} />;
  }
  if (resource.kind === "item" && resource.mimeType.startsWith("image/") && canvasId) return <img {...props} src={blobUrl(canvasId, resource.blobHash)} />;
  return <img alt={props.alt} title={`Image unavailable on this canvas: ${props.src}`} className="markdown-resource-missing" />;
}

function MarkdownLink({ node: _node, ...props }: ComponentProps<"a"> & ExtraProps) {
  const { resolve, canvasId, prefix } = useContext(ResolveIn);
  const resource = props.href ? resolve(props.href) : null;
  if (resource?.kind === "item" && canvasId) return <Link {...props} to={`${itemPath(canvasId, resource.itemId)}${resource.fragment ? `#${resource.fragment}` : ""}`} />;
  if (resource && ["missing", "ambiguous", "unsafe"].includes(resource.kind)) return <span className="markdown-resource-missing" title={`${resource.kind === "ambiguous" ? "More than one saved file matches" : "File unavailable on this canvas"}: ${props.href}`}>{props.children}</span>;
  return <a {...props} onClick={event => {
    if (!props.href?.startsWith("#")) return;
    let fragment: string;
    try { fragment = decodeURIComponent(props.href.slice(1)); } catch { return; }
    const target = document.getElementById(`${prefix}-${fragment}`);
    const scroller = event.currentTarget.closest(".md-view");
    if (!target || !scroller) return;
    event.preventDefault();
    const scale = scroller.getBoundingClientRect().height / (scroller as HTMLElement).offsetHeight;
    scroller.scrollTop += (target.getBoundingClientRect().top - scroller.getBoundingClientRect().top) / scale - (parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0);
  }} />;
}

const COMPONENTS: Components = { img: MarkdownImage, a: MarkdownLink };

/**
 * **The markdown renderer, and everything it drags with it.**
 *
 * This module exists to be the far side of a `React.lazy` boundary — see
 * `markdown.tsx`, which is what everything else imports. Nothing else may
 * import `react-markdown`, `remark-gfm` or `remark-breaks`: one static import
 * anywhere else puts the whole micromark/mdast/hast stack back into the entry
 * chunk and the split silently stops working.
 *
 * That stack measured **~175 KB of a 758 KB entry chunk** on 1 Sep 2026 —
 * 23%, and the largest single thing in it after react-dom. The plugins have to
 * live on this side too: `remarkGfm` is a value, so importing it beside a lazy
 * renderer would keep `micromark-extension-gfm` eagerly loaded and leave the
 * boundary decorative. Callers pass `breaks` as a flag rather than passing
 * plugins in, for exactly that reason.
 */
export default function MarkdownBody({
  children,
  breaks = false,
  rehypePlugins,
  attention,
  plain = false,
  careful,
}: {
  children: string;
  attention?: AttentionDocument | undefined;
  plain?: boolean | undefined;
  /** A single newline is a line break — for items whose text was typed as
   * prose rather than authored as markdown. `ItemView` explains the rule. */
  breaks?: boolean | undefined;
  rehypePlugins?: PluggableList | undefined;
  careful?: boolean | undefined;
}) {
  /**
   * **Subscribed to the canvas only once a link here needs it** (26 Sep 2026).
   *
   * This subscribed every note to the whole canvas, and react-markdown parses
   * on every render — so any operation by anybody re-parsed every note on the
   * screen. Measured on 250 notes at 4x CPU: one collaborator dragging one
   * item, 15,000 markdown renders for 60 moves and half-second frames.
   *
   * A link or image resolves against the canvas only when it is a path to one
   * of its files; a fragment, an external address or a refused scheme is
   * settled without it (`markdownTargetOffCanvas`, the same rule
   * `markdownResource` starts with). So the first render reads the canvas
   * without subscribing, and a note that met a path subscribes from then on,
   * so a file it points at being renamed or replaced still reaches it. A note
   * whose every link is external never subscribes at all.
   */
  const [followsCanvas, setFollowsCanvas] = useState(false);
  const metPath = useRef(false);
  const subscribed = useCanvasStore(s => attention && followsCanvas ? s.canvas : null);
  const canvasId = useCanvasStore(s => attention ? s.canvasId : null);
  const resolve = (url: string) => {
    if (!attention) return null;
    const offCanvas = markdownTargetOffCanvas(url);
    if (offCanvas) return offCanvas;
    metPath.current = true;
    const canvas = subscribed ?? useCanvasStore.getState().canvas;
    const source = canvas?.items[attention.itemId];
    return source && canvas ? markdownResource(canvas, source, attention.versionId, url) : null;
  };
  // After a render whose links met a path: the first one, or one whose text
  // changed to include a path. Once following, it stays following.
  useEffect(() => {
    if (metPath.current && !followsCanvas) setFollowsCanvas(true);
  }, [followsCanvas, children]);
  const prefix = useId().replace(/[^a-zA-Z0-9]/g, "");
  const headings = useMemo(() => () => (tree: Root) => {
    const seen = new Map<string, number>();
    const text = (node: Root | RootContent): string => "value" in node ? String(node.value) : "children" in node ? node.children.map(text).join("") : "";
    const walk = (node: Root | RootContent) => {
      if (node.type === "element" && /^h[1-6]$/.test(node.tagName)) {
        const slug = text(node).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "section";
        const count = seen.get(slug) ?? 0; seen.set(slug, count + 1);
        node.properties.id = `${prefix}-${slug}${count ? `-${count}` : ""}`;
      }
      if ("children" in node) node.children.forEach(walk);
    };
    walk(tree);
  }, [prefix]);
  const carefulMode =
    careful ??
    (attention
      ? isAgentAuthoredItem(
          (subscribed ?? useCanvasStore.getState().canvas)?.items[attention.itemId],
        )
      : false);
  const content = plain ? <span style={{ whiteSpace: "pre-wrap" }}>{children}</span> : (
    <ResolveIn.Provider value={{ resolve, canvasId, prefix, careful: carefulMode }}>
      <ReactMarkdown
        remarkPlugins={breaks ? BREAKS_PLUGINS : PLUGINS}
        urlTransform={safeUrlTransform}
        rehypePlugins={[headings, ...(rehypePlugins ?? [])]}
        components={COMPONENTS}
      >
        {children}
      </ReactMarkdown>
    </ResolveIn.Provider>
  );
  return attention ? <><FragmentScroll active={attention.active} prefix={prefix} source={children} /><TextAttentionView document={attention}>{content}</TextAttentionView></> : content;
}
