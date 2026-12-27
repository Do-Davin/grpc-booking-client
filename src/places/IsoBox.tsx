import { FACE_SHADE, boxFaces, shade, type Box, type Hsl } from "./iso";

interface IsoBoxProps extends Box {
  color: Hsl;
}

/** A solid box drawn as its three visible, individually shaded faces. */
export function IsoBox({ color, ...box }: IsoBoxProps) {
  const faces = boxFaces(box);
  const edge = shade(color, FACE_SHADE.edge);
  return (
    <g stroke={edge} strokeWidth={0.6} strokeLinejoin="round">
      <polygon points={faces.left} fill={shade(color, FACE_SHADE.left)} />
      <polygon points={faces.right} fill={shade(color, FACE_SHADE.right)} />
      <polygon points={faces.top} fill={shade(color, FACE_SHADE.top)} />
    </g>
  );
}
