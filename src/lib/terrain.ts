import { BufferAttribute, BufferGeometry } from "three";

const GRID = 449;
const ASSET = "/assets/cervin.bin";

function coordinate(index: number) {
  const n = index - (GRID - 1) / 2;
  return (
    (9 * n + Math.sign(n) * 4 * Math.max(0, Math.abs(n) - 160) ** 2) / 1000
  );
}

export function buildTerrain(buffer: ArrayBuffer, stride: 1 | 2) {
  if (buffer.byteLength !== GRID ** 2 * 2)
    throw new Error("Invalid elevation file");
  const elevation = new DataView(buffer);
  const size = (GRID - 1) / stride + 1;
  const positions = new Float32Array(size ** 2 * 3);
  const indices = new Uint32Array((size - 1) ** 2 * 6);
  let vertex = 0;
  let index = 0;
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const field = row * stride * GRID + col * stride;
      positions[vertex++] = coordinate(col * stride);
      positions[vertex++] = elevation.getInt16(2 * field, true) / 10000;
      positions[vertex++] = coordinate(row * stride);
      if (row === size - 1 || col === size - 1) continue;
      const a = row * size + col;
      const b = a + size;
      indices[index++] = a;
      indices[index++] = b;
      indices[index++] = a + 1;
      indices[index++] = a + 1;
      indices[index++] = b;
      indices[index++] = b + 1;
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.computeVertexNormals();
  return geometry;
}

export async function fetchTerrain() {
  const response = await fetch(ASSET);
  if (!response.ok) throw new Error("Elevation data could not be loaded");
  return response.arrayBuffer();
}
