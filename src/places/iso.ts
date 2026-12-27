// Isometric projection, geometry and automatic layout for the place scene.
//
// World space: x runs toward the lower right of the screen, y toward the
// lower left, z up. Units are roughly SVG pixels before viewBox scaling.
// All dimensions are illustrative, not physical restaurant measurements.

import {
  PlaceResponse_PlaceType,
  type PlaceResponse,
} from "../generated/place_pb";

// ---------------------------------------------------------------------------
// Projection
// ---------------------------------------------------------------------------

const COS30 = Math.cos(Math.PI / 6);
const SIN30 = 0.5;

export interface Vec2 {
  x: number;
  y: number;
}

/** Axis-aligned box: (x, y, z) is the corner nearest the world origin. */
export interface Box {
  x: number;
  y: number;
  z: number;
  w: number; // extent along x
  d: number; // extent along y
  h: number; // extent along z
}

/** 30-degree isometric projection of a world point onto the screen. */
export function project(x: number, y: number, z: number): Vec2 {
  return { x: (x - y) * COS30, y: (x + y) * SIN30 - z };
}

export function toPoints(points: Vec2[]): string {
  return points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
}

/**
 * The three faces of a box visible from the viewer, as SVG polygon points.
 * `right` is the +x face (lower right), `left` the +y face (lower left).
 */
export function boxFaces({ x, y, z, w, d, h }: Box) {
  const t = z + h;
  return {
    top: toPoints([
      project(x, y, t),
      project(x + w, y, t),
      project(x + w, y + d, t),
      project(x, y + d, t),
    ]),
    right: toPoints([
      project(x + w, y, z),
      project(x + w, y + d, z),
      project(x + w, y + d, t),
      project(x + w, y, t),
    ]),
    left: toPoints([
      project(x, y + d, z),
      project(x + w, y + d, z),
      project(x + w, y + d, t),
      project(x, y + d, t),
    ]),
  };
}

/** Screen silhouette of a box: a hexagon. Used as a click target. */
export function boxOutline({ x, y, z, w, d, h }: Box): string {
  const t = z + h;
  return toPoints([
    project(x, y, t),
    project(x + w, y, t),
    project(x + w, y, z),
    project(x + w, y + d, z),
    project(x, y + d, z),
    project(x, y + d, t),
  ]);
}

/** Flat rectangle on the plane at height z, as polygon points. */
export function flatRect(
  x: number,
  y: number,
  w: number,
  d: number,
  z: number,
): string {
  return toPoints([
    project(x, y, z),
    project(x + w, y, z),
    project(x + w, y + d, z),
    project(x, y + d, z),
  ]);
}

// ---------------------------------------------------------------------------
// Colour and shading
// ---------------------------------------------------------------------------

export interface Hsl {
  h: number;
  s: number;
  l: number;
}

/** Lightness-shifted HSL colour string. */
export function shade({ h, s, l }: Hsl, dl = 0): string {
  const lightness = Math.min(100, Math.max(0, l + dl));
  return `hsl(${h} ${s}% ${lightness}%)`;
}

/** Light comes from the upper left: top brightest, +x face darker, +y darkest. */
export const FACE_SHADE = { top: 0, right: -9, left: -18, edge: -30 };

export const palette = {
  ground: { h: 220, s: 16, l: 94 },
  roomFloor: { h: 33, s: 42, l: 76 },
  roomWall: { h: 40, s: 24, l: 91 },
  window: { h: 200, s: 62, l: 84 },
  tableTop: { h: 24, s: 52, l: 54 },
  roomTableTop: { h: 30, s: 34, l: 64 },
  tableLeg: { h: 24, s: 34, l: 30 },
  chair: { h: 198, s: 34, l: 50 },
  sideboard: { h: 22, s: 30, l: 42 },
  plantPot: { h: 14, s: 45, l: 50 },
  plantLeaf: { h: 135, s: 38, l: 44 },
  crate: { h: 0, s: 0, l: 70 },
  accent: { h: 212, s: 82, l: 56 },
  selectedFloor: { h: 212, s: 60, l: 84 },
  selectedTop: { h: 212, s: 70, l: 60 },
} satisfies Record<string, Hsl>;

// ---------------------------------------------------------------------------
// Table geometry
// ---------------------------------------------------------------------------

export const TABLE_TOP_Z = 26;
export const TABLE_TOP_THICKNESS = 4;
export const TABLE_LEG = 3;
export const CHAIR_SEAT = 16;
export const CHAIR_GAP = 3;
export const CHAIR_SEAT_Z = 12;
export const CHAIR_BACK_H = 15;
const CHAIR_MARGIN = CHAIR_GAP + CHAIR_SEAT;
const SEAT_PITCH = 26;

/** Which table edge a chair stands at. "-y" and "-x" are the far edges. */
export type ChairSide = "-x" | "+x" | "-y" | "+y";

export interface ChairSpec {
  side: ChairSide;
  x: number; // seat origin, relative to the table top origin
  y: number;
}

export interface TableGeometry {
  w: number; // table top size
  d: number;
  margin: number; // space reserved for chairs on every side
  totalW: number; // footprint including chairs
  totalD: number;
  chairs: ChairSpec[];
}

/**
 * Table size and chair positions for a capacity. Two seats sit face to face;
 * four or more get one chair at each end and the rest along the long sides.
 */
export function tableGeometry(capacity: number): TableGeometry {
  const seats = Math.max(0, Math.floor(capacity));
  const ends = seats >= 4 ? 2 : 0;
  const along = seats - ends;
  const far = Math.ceil(along / 2);
  const near = Math.floor(along / 2);
  const w = Math.max(36, far * SEAT_PITCH + 10);
  const d = seats >= 4 ? 40 : 36;

  const chairs: ChairSpec[] = [];
  const row = (count: number, side: "-y" | "+y") => {
    for (let i = 0; i < count; i++) {
      chairs.push({
        side,
        x: (w / count) * (i + 0.5) - CHAIR_SEAT / 2,
        y: side === "-y" ? -CHAIR_MARGIN : d + CHAIR_GAP,
      });
    }
  };
  row(far, "-y");
  row(near, "+y");
  if (ends) {
    const y = d / 2 - CHAIR_SEAT / 2;
    chairs.push({ side: "-x", x: -CHAIR_MARGIN, y });
    chairs.push({ side: "+x", x: w + CHAIR_GAP, y });
  }

  return {
    w,
    d,
    margin: CHAIR_MARGIN,
    totalW: w + 2 * CHAIR_MARGIN,
    totalD: d + 2 * CHAIR_MARGIN,
    chairs,
  };
}

export const TABLE_HEIGHT = CHAIR_SEAT_Z + 3 + CHAIR_BACK_H;

// ---------------------------------------------------------------------------
// Room geometry
// ---------------------------------------------------------------------------

export const ROOM_FLOOR_H = 6;
export const ROOM_WALL_T = 6;
export const ROOM_WALL_H = 44;
export const ROOM_PAD = 12;
export const ROOM_BACK_STRIP = 16; // sideboard zone along the back wall
export const ROOM_SET_CELL = 88;
export const ROOM_HEIGHT = ROOM_FLOOR_H + ROOM_WALL_H;

export interface RoomGeometry {
  w: number;
  d: number;
  sets: number[]; // seats per illustrative table set
  cols: number;
  rows: number;
}

/** Room size grows with capacity: one illustrative table set per 4 seats. */
export function roomGeometry(capacity: number): RoomGeometry {
  const seats = Math.max(0, Math.floor(capacity));
  const sets: number[] = [];
  for (let left = seats; left > 0; left -= 4) sets.push(Math.min(4, left));
  const cols = Math.max(1, Math.min(3, sets.length));
  const rows = Math.max(1, Math.ceil(sets.length / cols));
  const inner = (n: number) => ROOM_PAD + n * ROOM_SET_CELL + ROOM_PAD;
  return {
    w: Math.max(140, ROOM_WALL_T + inner(cols)),
    d: ROOM_WALL_T + ROOM_BACK_STRIP + inner(rows),
    sets,
    cols,
    rows,
  };
}

// ---------------------------------------------------------------------------
// Place helpers and automatic layout
// ---------------------------------------------------------------------------

export type PlaceKind = "room" | "table" | "other";

export function placeKind(place: PlaceResponse): PlaceKind {
  switch (place.type) {
    case PlaceResponse_PlaceType.ROOM:
      return "room";
    case PlaceResponse_PlaceType.TABLE:
      return "table";
    default:
      return "other";
  }
}

export function placeTypeLabel(place: PlaceResponse): string {
  const kind = placeKind(place);
  return kind === "room" ? "Room" : kind === "table" ? "Table" : "Unspecified";
}

export function seatsLabel(capacity: number): string {
  return `${capacity} ${capacity === 1 ? "seat" : "seats"}`;
}

const OTHER_SIZE = 40;
const OTHER_HEIGHT = 24;
const ITEM_GAP = 56;
const GROUND_MARGIN = 28;
const GROUND_THICKNESS = 8;
const LABEL_HALF_WIDTH = 72;
const LABEL_HEIGHT = 40;

export interface PlacedItem {
  place: PlaceResponse;
  kind: PlaceKind;
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
}

export interface SceneLayout {
  items: PlacedItem[]; // in back-to-front draw order
  ground: Box;
  viewBox: string;
}

function footprint(place: PlaceResponse) {
  const kind = placeKind(place);
  if (kind === "room") {
    const room = roomGeometry(place.capacity);
    return { kind, w: room.w, d: room.d, h: ROOM_HEIGHT };
  }
  if (kind === "table") {
    const table = tableGeometry(place.capacity);
    return { kind, w: table.totalW, d: table.totalD, h: TABLE_HEIGHT };
  }
  return { kind, w: OTHER_SIZE, d: OTHER_SIZE, h: OTHER_HEIGHT };
}

/**
 * Screen point for the baseline of an item's lower label line. Room labels
 * float above the middle of the back wall, clear of the furniture; table
 * labels float above the table, high enough to clear the far chairs.
 */
export function labelAnchor(item: PlacedItem): Vec2 {
  if (item.kind === "room") {
    return project(item.x + item.w / 2, item.y + ROOM_WALL_T / 2, item.h + 14);
  }
  return project(item.x + item.w / 2, item.y + item.d / 2, item.h + 40);
}

const byName = (a: PlaceResponse, b: PlaceResponse) =>
  a.name.localeCompare(b.name, undefined, { numeric: true });

/**
 * Automatic layout without database coordinates: rooms in a row along the
 * back, tables (and any unspecified places) in a square grid in front.
 * Items are returned row by row along y, then along x, which is a correct
 * painter's order for non-overlapping footprints.
 */
export function layoutPlaces(places: PlaceResponse[]): SceneLayout {
  const rooms = places.filter((p) => placeKind(p) === "room").sort(byName);
  const rest = places.filter((p) => placeKind(p) !== "room").sort(byName);

  const roomItems: PlacedItem[] = [];
  let cursor = 0;
  let roomDepth = 0;
  for (const place of rooms) {
    const f = footprint(place);
    roomItems.push({ place, ...f, x: cursor, y: 0 });
    cursor += f.w + ITEM_GAP;
    roomDepth = Math.max(roomDepth, f.d);
  }
  const roomRowWidth = Math.max(0, cursor - ITEM_GAP);

  const sizes = rest.map(footprint);
  const cols = Math.max(1, Math.ceil(Math.sqrt(rest.length)));
  const cellW = Math.max(0, ...sizes.map((s) => s.w)) + ITEM_GAP;
  const cellD = Math.max(0, ...sizes.map((s) => s.d)) + ITEM_GAP;
  const gridWidth = rest.length ? Math.min(cols, rest.length) * cellW - ITEM_GAP : 0;
  const gridY = rooms.length ? roomDepth + ITEM_GAP : 0;

  // Centre the narrower zone under the wider one.
  const width = Math.max(roomRowWidth, gridWidth);
  const roomShift = (width - roomRowWidth) / 2;
  const gridShift = (width - gridWidth) / 2;
  for (const item of roomItems) item.x += roomShift;

  const gridItems: PlacedItem[] = rest.map((place, i) => {
    const f = sizes[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    return {
      place,
      ...f,
      x: gridShift + col * cellW + (cellW - ITEM_GAP - f.w) / 2,
      y: gridY + row * cellD + (cellD - ITEM_GAP - f.d) / 2,
    };
  });

  const items = [...roomItems, ...gridItems];
  const depth = items.reduce((m, it) => Math.max(m, it.y + it.d), 0);

  const ground: Box = {
    x: -GROUND_MARGIN,
    y: -GROUND_MARGIN,
    z: -GROUND_THICKNESS,
    w: width + 2 * GROUND_MARGIN,
    d: depth + 2 * GROUND_MARGIN,
    h: GROUND_THICKNESS,
  };

  // Bounds: ground silhouette, item tops and the label above each item.
  const pts: Vec2[] = [];
  const corners = (b: Box) => {
    for (const cx of [b.x, b.x + b.w])
      for (const cy of [b.y, b.y + b.d])
        for (const cz of [b.z, b.z + b.h]) pts.push(project(cx, cy, cz));
  };
  corners(ground);
  for (const it of items) {
    corners({ x: it.x, y: it.y, z: 0, w: it.w, d: it.d, h: it.h });
    const label = labelAnchor(it);
    pts.push(
      { x: label.x - LABEL_HALF_WIDTH, y: label.y - LABEL_HEIGHT },
      { x: label.x + LABEL_HALF_WIDTH, y: label.y + 6 },
    );
  }
  const pad = 12;
  const minX = Math.min(...pts.map((p) => p.x)) - pad;
  const maxX = Math.max(...pts.map((p) => p.x)) + pad;
  const minY = Math.min(...pts.map((p) => p.y)) - pad;
  const maxY = Math.max(...pts.map((p) => p.y)) + pad;

  return {
    items,
    ground,
    viewBox: `${minX.toFixed(1)} ${minY.toFixed(1)} ${(maxX - minX).toFixed(1)} ${(maxY - minY).toFixed(1)}`,
  };
}
