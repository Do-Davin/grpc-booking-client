import { IsoBox } from "./IsoBox";
import { IsoTable } from "./IsoTable";
import {
  FACE_SHADE,
  ROOM_BACK_STRIP,
  ROOM_FLOOR_H,
  ROOM_PAD,
  ROOM_SET_CELL,
  ROOM_WALL_H,
  ROOM_WALL_T,
  palette,
  project,
  roomGeometry,
  shade,
  tableGeometry,
  toPoints,
  type Hsl,
} from "./iso";

interface IsoRoomProps {
  x: number;
  y: number;
  z?: number;
  capacity: number;
  floorColor?: Hsl;
}

const DOOR_W = 30;
const PLANK = 18;

/**
 * A cut-away room: floor slab, two back walls (door and window), a sideboard,
 * a plant and illustrative table sets whose seats add up to the capacity.
 */
export function IsoRoom({ x, y, z = 0, capacity, floorColor = palette.roomFloor }: IsoRoomProps) {
  const room = roomGeometry(capacity);
  const { w, d } = room;
  const T = ROOM_WALL_T;
  const fz = z + ROOM_FLOOR_H; // floor surface

  // Floor planks along x.
  const planks: string[] = [];
  for (let py = y + T + PLANK; py < y + d - 2; py += PLANK) {
    planks.push(toPoints([project(x + T, py, fz), project(x + w, py, fz)]));
  }

  // Left wall (along y) with a door gap near the front.
  const doorEnd = d - ROOM_PAD;
  const doorStart = doorEnd - DOOR_W;

  // Window on the inner face of the back wall (along x, at y + T).
  const winX1 = x + w * 0.55;
  const winX2 = x + w - ROOM_PAD - 10;
  const winZ1 = fz + 18;
  const winZ2 = fz + 36;
  const windowPts = toPoints([
    project(winX1, y + T, winZ1),
    project(winX2, y + T, winZ1),
    project(winX2, y + T, winZ2),
    project(winX1, y + T, winZ2),
  ]);
  const mullion = toPoints([
    project((winX1 + winX2) / 2, y + T, winZ1),
    project((winX1 + winX2) / 2, y + T, winZ2),
  ]);

  const sideboardW = Math.min(70, (w - T) * 0.4);
  const innerX = x + T + ROOM_PAD;
  const innerY = y + T + ROOM_BACK_STRIP + ROOM_PAD;

  return (
    <g>
      <IsoBox x={x} y={y} z={z} w={w} d={d} h={ROOM_FLOOR_H} color={floorColor} />
      <g stroke={shade(floorColor, -12)} strokeWidth={0.5}>
        {planks.map((p) => (
          <polyline key={p} points={p} />
        ))}
      </g>

      <IsoBox x={x} y={y} z={fz} w={T} d={doorStart} h={ROOM_WALL_H} color={palette.roomWall} />
      <IsoBox
        x={x}
        y={y + doorEnd}
        z={fz}
        w={T}
        d={d - doorEnd}
        h={ROOM_WALL_H}
        color={palette.roomWall}
      />
      <IsoBox x={x + T} y={y} z={fz} w={w - T} d={T} h={ROOM_WALL_H} color={palette.roomWall} />
      <polygon
        points={windowPts}
        fill={shade(palette.window)}
        stroke={shade(palette.window, FACE_SHADE.edge)}
        strokeWidth={0.8}
      />
      <polyline points={mullion} stroke={shade(palette.window, FACE_SHADE.edge)} strokeWidth={0.8} />

      <IsoBox
        x={x + T + ROOM_PAD}
        y={y + T}
        z={fz}
        w={sideboardW}
        d={12}
        h={20}
        color={palette.sideboard}
      />
      <IsoBox x={x + w - 22} y={y + T + 3} z={fz} w={10} d={10} h={10} color={palette.plantPot} />
      <IsoBox x={x + w - 24} y={y + T + 1} z={fz + 10} w={14} d={14} h={16} color={palette.plantLeaf} />

      {room.sets.map((seats, i) => {
        const table = tableGeometry(seats);
        const col = i % room.cols;
        const row = Math.floor(i / room.cols);
        return (
          <IsoTable
            key={i}
            x={innerX + col * ROOM_SET_CELL + (ROOM_SET_CELL - table.totalW) / 2}
            y={innerY + row * ROOM_SET_CELL + (ROOM_SET_CELL - table.totalD) / 2}
            z={fz}
            capacity={seats}
            topColor={palette.roomTableTop}
          />
        );
      })}
    </g>
  );
}
