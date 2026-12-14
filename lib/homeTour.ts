export type TourRect = { x: number; y: number; width: number; height: number };

type Tour = { place: string };

type Snapshot = {
  tour: Tour | null;
  rects: Record<string, TourRect>;
};

let tour: Tour | null = null;
const rects: Record<string, TourRect> = {};
let snapshot: Snapshot = { tour: null, rects: {} };
const listeners = new Set<() => void>();
let scrollOffset = 0;
let scroller: ((y: number) => void) | null = null;
let remeasure: (() => void) | null = null;
let nudgeUntil = 0;
let nudgeKey = "";

function publish() {
  snapshot = { tour, rects: { ...rects } };
  listeners.forEach((listener) => listener());
}

export function armHomeTour(place: string) {
  tour = { place };
  nudgeUntil = 0;
  nudgeKey = "";
  publish();
}

export function bindHomeScroller(fn: ((y: number) => void) | null) {
  scroller = fn;
}

export function noteHomeScroll(offset: number) {
  scrollOffset = offset;
}

export function registerTourRemeasure(fn: (() => void) | null) {
  remeasure = fn;
}

export function remeasureTour() {
  remeasure?.();
}

export function nudgeSummaryIntoView(overflow: number, key = "summary") {
  if (!scroller || overflow < 16) return;
  if (key === nudgeKey && Date.now() < nudgeUntil) return;
  nudgeKey = key;
  nudgeUntil = Date.now() + 520;
  const y = scrollOffset + overflow;
  scrollOffset = y;
  scroller(y);
}

export function clearHomeTour() {
  tour = null;
  publish();
}

export function setTourRect(name: string, rect: TourRect) {
  const prev = rects[name];
  if (
    prev &&
    Math.round(prev.x) === Math.round(rect.x) &&
    Math.round(prev.y) === Math.round(rect.y) &&
    Math.round(prev.width) === Math.round(rect.width) &&
    Math.round(prev.height) === Math.round(rect.height)
  ) {
    return;
  }
  rects[name] = rect;
  publish();
}

export function subscribeHomeTour(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function homeTourSnapshot() {
  return snapshot;
}
