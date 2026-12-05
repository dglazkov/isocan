// @vitest-environment jsdom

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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { HomeInboxItem } from "@isocan/core/inbox-model";
import { HomeInbox } from "../src/components/shell/HomeInbox.tsx";
import { PromptPill } from "../src/components/shell/PromptPill.tsx";
import { AgentDock } from "../src/components/shell/AgentDock.tsx";
import MarkdownBody from "../src/lib/markdown-body.tsx";
import { ShareDialog } from "../src/components/ShareDialog.tsx";
import { useCanvasStore } from "../src/stores/canvasStore.ts";
import { useUiStore } from "../src/stores/uiStore.ts";

vi.hoisted(() => {
  if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: () => ({
        matches: false,
        media: "",
        onchange: null,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
        dispatchEvent: () => false,
      }),
    });
  }
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const actor = { id: "usr_ada", name: "Ada" };
let host: HTMLDivElement;
let root: Root;

function mkInboxItem(n: number): HomeInboxItem {
  return {
    id: `item_${n}`,
    kind: "mention",
    priority: 1,
    canvasId: `prj_${n}`,
    canvasTitle: `Canvas ${n}`,
    threadId: `thr_${n}`,
    authorId: "usr_sam",
    authorName: "Sam",
    body: `Ping #${n}`,
    createdAt: `2026-12-02T10:${String(n).padStart(2, "0")}:00Z`,
    href: `/p/prj_${n}`,
    canvasHref: `/p/prj_${n}`,
    unread: true,
    earlierCount: 0,
  };
}

beforeEach(() => {
  localStorage.clear();
  useCanvasStore.setState({ record: null, canvas: null, sessions: [], capability: "own" });
  useUiStore.setState({ selectedItemIds: [], experiments: [] });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  host.remove();
  vi.restoreAllMocks();
});

describe("HomeInbox 3/10/scroll cap (OS1 cbce6d3d)", () => {
  it("caps at 3 rows initially, expands to scrollable list past 10, and collapses back", async () => {
    const items = Array.from({ length: 12 }, (_, i) => mkInboxItem(i + 1));
    await act(async () => {
      root.render(
        h(HomeInbox, {
          actor,
          model: { items, unreadCount: 12, askCount: 0, mentionCount: 12 },
        }),
      );
    });

    const rows = () => host.querySelectorAll(".shell-home-inbox-row");
    const list = () => host.querySelector<HTMLElement>(".shell-home-inbox-list")!;
    const moreBtn = () => host.querySelector<HTMLButtonElement>(".shell-home-inbox-more")!;

    expect(rows()).toHaveLength(3);
    expect(list().dataset.scrollable).toBe("false");
    expect(moreBtn().textContent).toBe("Show 9 more");

    await act(async () => {
      moreBtn().click();
    });
    expect(rows()).toHaveLength(12);
    expect(list().dataset.scrollable).toBe("true");
    expect(moreBtn().textContent).toBe("Show less");

    await act(async () => {
      moreBtn().click();
    });
    expect(rows()).toHaveLength(3);
  });
});

describe("gcert <2h warning & offline recovery popover (OS1 fa11a206)", () => {
  it("renders clickable recovery popover on PromptPill and AgentDock", async () => {
    const onCheck = vi.fn();
    await act(async () => {
      root.render(
        h(PromptPill, {
          canvasId: "prj_1",
          actor,
          gcertStatus: { remainingSec: 45 * 60 },
          onCheckConnection: onCheck,
        }),
      );
    });

    const pill = host.querySelector<HTMLButtonElement>(".shell-auth-pill")!;
    expect(pill).toBeTruthy();
    expect(pill.dataset.level).toBe("expiring");
    expect(pill.textContent).toContain("45m");

    await act(async () => {
      pill.click();
    });
    const popover = host.querySelector(".shell-auth-popover")!;
    expect(popover.textContent).toContain("gcert");
    const checkBtn = Array.from(popover.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Check connection"),
    )!;
    await act(async () => {
      checkBtn.click();
    });
    expect(onCheck).toHaveBeenCalledTimes(1);

    // AgentDock offline recovery pill even when remainingSec is unknown.
    await act(async () => {
      root.render(
        h(AgentDock, {
          canvasId: "prj_1",
          actor,
          gcertStatus: { remainingSec: null, offline: true, previouslyConnected: true },
          onCheckConnection: onCheck,
        }),
      );
    });
    const dockPill = host.querySelector<HTMLButtonElement>(".shell-auth-pill")!;
    expect(dockPill.dataset.level).toBe("offline");
    await act(async () => {
      dockPill.click();
    });
    expect(host.querySelector(".shell-auth-popover")?.textContent).toContain("gcert");
  });
});

describe("MarkdownBody careful external image suppression (OS1 ADR 0336 D5)", () => {
  it("renders external images as click-to-open links when careful=true", async () => {
    await act(async () => {
      root.render(
        h(MarkdownBody, {
          careful: true,
          children: "![Tracker](https://evil.example/pixel.png)",
        }),
      );
    });
    expect(host.querySelector("img")).toBeNull();
    const link = host.querySelector<HTMLAnchorElement>("a.markdown-external-image-link")!;
    expect(link).toBeTruthy();
    expect(link.href).toBe("https://evil.example/pixel.png");
    expect(link.textContent).toContain("Tracker");
  });

  it("keeps external images rendered when careful=false", async () => {
    await act(async () => {
      root.render(
        h(MarkdownBody, {
          careful: false,
          children: "![Diagram](https://docs.example/diagram.png)",
        }),
      );
    });
    const img = host.querySelector<HTMLImageElement>("img")!;
    expect(img).toBeTruthy();
    expect(img.src).toBe("https://docs.example/diagram.png");
  });
});

describe("ShareDialog local workbench warning (OS1 8518bd34)", () => {
  it("warns before sharing when the canvas holds local workbench session items", async () => {
    const realFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ grants: [], spaces: [], groups: [], attesters: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    ) as unknown as typeof fetch;

    try {
      useCanvasStore.setState({
        record: {
          id: "prj_wb",
          title: "Local Session",
          description: "",
          properties: {},
          createdAt: "2026-12-01T00:00:00Z",
          createdBy: actor,
          updatedAt: "2026-12-01T00:00:00Z",
          updatedBy: actor,
        },
        canvas: {
          items: {
            itm_sess: {
              id: "itm_sess",
              x: 0,
              y: 0,
              width: 300,
              height: 200,
              title: "Session",
              description: "",
              properties: { kind: "session", "workbench.driver": "antigravity" },
              versions: [],
              currentVersionId: "",
              createdAt: "2026-12-01T00:00:00Z",
              createdBy: actor,
              updatedAt: "2026-12-01T00:00:00Z",
              updatedBy: actor,
            },
          },
          threads: {},
          trash: [],
        },
        sessions: [],
        capability: "own",
      });

      await act(async () => {
        root.render(h(ShareDialog, { actor, onClose: () => {} }));
      });
      const banner = host.querySelector('[data-testid="share-local-workbench-warning"]');
      expect(banner).toBeTruthy();
      expect(banner?.textContent).toContain("1 item");
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
