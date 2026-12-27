import { IsoBox } from "./IsoBox";
import {
  CHAIR_BACK_H,
  CHAIR_SEAT,
  CHAIR_SEAT_Z,
  TABLE_LEG,
  TABLE_TOP_THICKNESS,
  TABLE_TOP_Z,
  palette,
  tableGeometry,
  type ChairSpec,
  type Hsl,
} from "./iso";

interface IsoTableProps {
  /** Origin of the table footprint, chairs included. */
  x: number;
  y: number;
  z?: number;
  capacity: number;
  topColor?: Hsl;
}

const SEAT_T = 3;
const BACK_T = 3;
const CHAIR_LEG = 2;

function Chair({ spec, x, y, z }: { spec: ChairSpec; x: number; y: number; z: number }) {
  const cx = x + spec.x;
  const cy = y + spec.y;
  const legSpan = CHAIR_SEAT - CHAIR_LEG - 2;
  const legs = [
    [1, 1],
    [1 + legSpan, 1],
    [1, 1 + legSpan],
    [1 + legSpan, 1 + legSpan],
  ];
  // The backrest stands on the edge away from the table.
  const back = {
    "-y": { x: cx, y: cy, w: CHAIR_SEAT, d: BACK_T },
    "+y": { x: cx, y: cy + CHAIR_SEAT - BACK_T, w: CHAIR_SEAT, d: BACK_T },
    "-x": { x: cx, y: cy, w: BACK_T, d: CHAIR_SEAT },
    "+x": { x: cx + CHAIR_SEAT - BACK_T, y: cy, w: BACK_T, d: CHAIR_SEAT },
  }[spec.side];
  return (
    <g>
      {legs.map(([lx, ly]) => (
        <IsoBox
          key={`${lx}-${ly}`}
          x={cx + lx}
          y={cy + ly}
          z={z}
          w={CHAIR_LEG}
          d={CHAIR_LEG}
          h={CHAIR_SEAT_Z}
          color={palette.tableLeg}
        />
      ))}
      <IsoBox
        x={cx}
        y={cy}
        z={z + CHAIR_SEAT_Z}
        w={CHAIR_SEAT}
        d={CHAIR_SEAT}
        h={SEAT_T}
        color={palette.chair}
      />
      <IsoBox {...back} z={z + CHAIR_SEAT_Z + SEAT_T} h={CHAIR_BACK_H} color={palette.chair} />
    </g>
  );
}

/**
 * A table with a thick top, four legs and chairs placed by capacity.
 * Drawn back to front: far chairs, legs, top, near chairs.
 */
export function IsoTable({ x, y, z = 0, capacity, topColor = palette.tableTop }: IsoTableProps) {
  const table = tableGeometry(capacity);
  const tx = x + table.margin;
  const ty = y + table.margin;
  const far = table.chairs.filter((c) => c.side === "-x" || c.side === "-y");
  const near = table.chairs.filter((c) => c.side === "+x" || c.side === "+y");
  const legInset = 3;
  const legs = [
    [legInset, legInset],
    [table.w - legInset - TABLE_LEG, legInset],
    [legInset, table.d - legInset - TABLE_LEG],
    [table.w - legInset - TABLE_LEG, table.d - legInset - TABLE_LEG],
  ];
  const depth = (c: ChairSpec) => c.x + c.y;

  return (
    <g>
      {far.sort((a, b) => depth(a) - depth(b)).map((c, i) => (
        <Chair key={`far-${i}`} spec={c} x={tx} y={ty} z={z} />
      ))}
      {legs.map(([lx, ly]) => (
        <IsoBox
          key={`leg-${lx}-${ly}`}
          x={tx + lx}
          y={ty + ly}
          z={z}
          w={TABLE_LEG}
          d={TABLE_LEG}
          h={TABLE_TOP_Z}
          color={palette.tableLeg}
        />
      ))}
      <IsoBox
        x={tx}
        y={ty}
        z={z + TABLE_TOP_Z}
        w={table.w}
        d={table.d}
        h={TABLE_TOP_THICKNESS}
        color={topColor}
      />
      {near.sort((a, b) => depth(a) - depth(b)).map((c, i) => (
        <Chair key={`near-${i}`} spec={c} x={tx} y={ty} z={z} />
      ))}
    </g>
  );
}
