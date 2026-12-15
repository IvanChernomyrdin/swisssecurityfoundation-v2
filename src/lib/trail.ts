import {
  CatmullRomCurve3,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
} from "three";

const spans = [
  [
    [1.12, 0.91],
    [1.01, 0.77],
    [0.84, 0.73],
    [0.91, 0.61],
    [0.75, 0.53],
    [0.69, 0.39],
  ],
  [
    [0.69, 0.39],
    [0.56, 0.34],
    [0.5, 0.26],
    [0.44, 0.29],
    [0.36, 0.2],
    [0.31, 0.19],
  ],
  [
    [0.31, 0.19],
    [0.25, 0.16],
    [0.19, 0.13],
    [0.13, 0.1],
    [0.11, 0.063],
    [0.052, 0.042],
    [0, 0],
  ],
] as const;
const subdivisions = 128;
const sides = 6;

// Intersect the actual triangular surface used for rendering within the central grid.
function pointOnMountain(terrain: BufferGeometry, x: number, z: number) {
  const size = 225;
  const centre = 112;
  const spacing = 0.018;
  const gridX = x / spacing + centre;
  const gridZ = z / spacing + centre;
  const col = Math.floor(gridX);
  const row = Math.floor(gridZ);
  const dx = gridX - col;
  const dz = gridZ - row;
  const elevation = terrain.getAttribute("position");
  const a = row * size + col;
  const topLeft = elevation.getY(a);
  const topRight = elevation.getY(a + 1);
  const bottomLeft = elevation.getY(a + size);
  const bottomRight = elevation.getY(a + size + 1);
  const height =
    dx + dz <= 1
      ? topLeft + (topRight - topLeft) * dx + (bottomLeft - topLeft) * dz
      : bottomRight +
        (bottomLeft - bottomRight) * (1 - dx) +
        (topRight - bottomRight) * (1 - dz);
  return new Vector3(x, height + 0.014, z);
}

export function buildTrail(terrain: BufferGeometry) {
  const legs = spans.map((span) => {
    const plan = new CatmullRomCurve3(
      span.map(([x, z]) => new Vector3(x, 0, z)),
    );
    const surface = new CatmullRomCurve3(
      plan.getSpacedPoints(72).map((p) => pointOnMountain(terrain, p.x, p.z)),
    );
    return {
      guide: new TubeGeometry(surface, subdivisions, 0.0045, sides),
      completed: new TubeGeometry(surface, subdivisions, 0.0075, sides),
    };
  });
  const stops = [
    ...spans.map((leg) => leg[0]),
    spans[spans.length - 1].at(-1)!,
  ].map(([x, z]) =>
    pointOnMountain(terrain, x, z).add(new Vector3(0, 0.012, 0)),
  );
  return { legs, stops };
}

export function revealTrail(
  legs: ReturnType<typeof buildTrail>["legs"],
  progress: number,
) {
  for (const [index, { completed }] of legs.entries()) {
    const fraction = Math.max(0, Math.min(1, progress - index));
    const segments = Math.floor(fraction * subdivisions);
    completed.setDrawRange(0, segments * sides * 6);
  }
}
