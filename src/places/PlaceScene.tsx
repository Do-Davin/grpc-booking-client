import { useMemo, type KeyboardEvent } from "react";
import type { PlaceResponse } from "../generated/place_pb";
import { IsoBox } from "./IsoBox";
import { IsoRoom } from "./IsoRoom";
import { IsoTable } from "./IsoTable";
import {
  boxOutline,
  flatRect,
  layoutPlaces,
  palette,
  labelAnchor,
  placeTypeLabel,
  seatsLabel,
  type PlacedItem,
} from "./iso";

interface PlaceSceneProps {
  places: PlaceResponse[];
  selectedId: number | null;
  onSelect: (id: number | null) => void;
  label: string;
}

const RING = 8;

function PlaceShape({ item, selected }: { item: PlacedItem; selected: boolean }) {
  const { x, y, place } = item;
  switch (item.kind) {
    case "room":
      return (
        <IsoRoom
          x={x}
          y={y}
          capacity={place.capacity}
          floorColor={selected ? palette.selectedFloor : undefined}
        />
      );
    case "table":
      return (
        <IsoTable
          x={x}
          y={y}
          capacity={place.capacity}
          topColor={selected ? palette.selectedTop : undefined}
        />
      );
    default:
      return (
        <IsoBox
          x={x}
          y={y}
          z={0}
          w={item.w}
          d={item.d}
          h={item.h}
          color={selected ? palette.selectedTop : palette.crate}
        />
      );
  }
}

/**
 * Isometric SVG scene of a branch's places. Layout is automatic; every place
 * is a focusable button (click, or Tab then Enter/Space; Escape clears).
 */
export function PlaceScene({ places, selectedId, onSelect, label }: PlaceSceneProps) {
  const layout = useMemo(() => layoutPlaces(places), [places]);

  const onItemKey = (e: KeyboardEvent, id: number) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(id);
    }
  };

  return (
    <svg
      className="place-scene"
      viewBox={layout.viewBox}
      role="group"
      aria-label={label}
      onClick={() => onSelect(null)}
      onKeyDown={(e) => {
        if (e.key === "Escape") onSelect(null);
      }}
    >
      <IsoBox {...layout.ground} color={palette.ground} />

      {layout.items.map((item) => {
        const { place } = item;
        const selected = place.id === selectedId;
        const ring = flatRect(item.x - RING, item.y - RING, item.w + 2 * RING, item.d + 2 * RING, 0);
        return (
          <g
            key={place.id}
            className={`iso-place iso-place--${item.kind}${selected ? " is-selected" : ""}`}
            role="button"
            tabIndex={0}
            aria-pressed={selected}
            aria-label={`${place.name}, ${placeTypeLabel(place)}, ${seatsLabel(place.capacity)}`}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(place.id);
            }}
            onKeyDown={(e) => onItemKey(e, place.id)}
          >
            <polygon
              className="iso-hit"
              points={boxOutline({ x: item.x, y: item.y, z: 0, w: item.w, d: item.d, h: item.h })}
            />
            <polygon className="iso-ring" points={ring} />
            <PlaceShape item={item} selected={selected} />
          </g>
        );
      })}

      {/* Labels sit on top of all geometry so they are never hidden. */}
      <g className="iso-labels">
        {layout.items.map((item) => {
          const { place } = item;
          const anchor = labelAnchor(item);
          return (
            <g
              key={place.id}
              className={`iso-label iso-label--${item.kind}${place.id === selectedId ? " is-selected" : ""}`}
              aria-hidden="true"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(place.id);
              }}
            >
              <text x={anchor.x} y={anchor.y - 18} className="iso-label-name">
                {place.name}
              </text>
              <text x={anchor.x} y={anchor.y} className="iso-label-meta">
                {placeTypeLabel(place)} · {seatsLabel(place.capacity)}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
