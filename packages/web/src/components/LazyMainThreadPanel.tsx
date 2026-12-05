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

import { lazy, Suspense, useLayoutEffect, useRef, type ComponentProps } from "react";
import { chatHiddenNow, openPanel, storedPanel } from "../lib/panels.ts";
import { useUiStore } from "../stores/uiStore.ts";

const Panel = lazy(() =>
  import("./MainThreadPanel.tsx").then((m) => ({ default: m.MainThreadPanel })),
);

/**
 * Lazy door for `MainThreadPanel`: restores the remembered left rail choice
 * synchronously before first paint (avoiding a minimap jump), then loads the
 * 47 KB Chat composer chunk only when the panel is open and not hidden (`?embed=1`).
 */
export function MainThreadPanel(props: ComponentProps<typeof Panel>) {
  const open = useUiStore((s) => s.mainPanelOpen);
  const initedFor = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (initedFor.current === props.canvasId) return;
    const stored = storedPanel(props.canvasId);
    initedFor.current = props.canvasId;
    openPanel(props.canvasId, stored === undefined ? "main" : stored, false, false);
  }, [props.canvasId]);

  if (!open || chatHiddenNow()) return null;
  return (
    <Suspense fallback={null}>
      <Panel {...props} />
    </Suspense>
  );
}
