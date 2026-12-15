import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import type { Texture, IUniform } from "three";

// A repeating volume in world space keeps flakes fixed relative to the terrain
// as the camera moves. Wrap at the outer edges of the camera's neighbourhood.
const flakesVertex = `
uniform float time;
uniform float ratio;
varying float opacity;
void main(){
  float seed = fract(position.x * .113 + position.z * .59);
  vec3 p = position;
  p.y -= time * (.105 + .144 * seed);
  p.x += time * .054 + sin(time * .92 + position.z * 5.) * .043;
  p.z += cos(time * .75 + position.x * 7.) * .04;
  vec3 offset = mod(p - cameraPosition + 3., 6.) - 3.;
  float d = length(offset);
  vec4 view = viewMatrix * vec4(cameraPosition + offset,1.);
  gl_Position = projectionMatrix * view;
  gl_PointSize = ratio * clamp((2.3 + seed * 2.6) / max(.45,-view.z), 1.1, 7.);
  opacity = (.45 + seed*.51) * smoothstep(.16,.68,d) * (1.-smoothstep(2.,2.97,d));
}`;
const flakesFragment = `
varying float opacity;
void main(){
  float r = length(gl_PointCoord - .5);
  gl_FragColor = vec4(.96,.982,1., opacity * (1.-smoothstep(.06,.5,r)));
}`;

// Upright wisps are anchored around the massif. The depth buffer cuts the
// rear banks off at rock faces, while the nearer clouds drift over the flanks.
const mistVertex = `
varying vec2 vUv;
void main(){
  vUv = uv;
  vec4 center = modelViewMatrix * vec4(0.,0.,0.,1.);
  center.xy += position.xy;
  gl_Position = projectionMatrix * center;
}`;
const mistFragment = `
uniform sampler2D cirrus;
uniform float time;
uniform float night;
uniform float seed;
uniform float strength;
varying vec2 vUv;
void main(){
  vec2 p = (vUv-.5)*2.;
  float envelope = max(0.,1.-dot(p,p));
  vec2 q = vUv * vec2(1.75,.48) + vec2(seed-time*.021,seed*.39-time*.003);
  float a = texture2D(cirrus,q).r;
  float b = texture2D(cirrus,q*2.08+vec2(time*.013,0.)).r;
  float c = texture2D(cirrus,q*4.8).r;
  float density = smoothstep(.18,.79,a*.62+b*.28+c*.10);
  vec3 tint = mix(vec3(.935,.968,1.),vec3(.39,.48,.60),night);
  gl_FragColor = vec4(tint, strength*envelope*density);
}`;

const banks = [
  // x, height, z, width, thickness, opacity
  [-2.7, 0.7, -1.7, 7, 0.98, 0.91],
  [-1.4, 1.04, -2.1, 5.5, 0.57, 0.73],
  [-1.7, 0.78, 1.45, 5.1, 0.69, 0.78],
  [1.18, 0.59, -1.24, 3.8, 0.72, 0.72],
  [0.55, 0.39, 1.45, 3.2, 0.53, 0.73],
  [1.57, 0.3, 0.38, 4.1, 0.7, 0.7],
  [-0.52, 1.26, -0.77, 2.1, 0.26, 0.45],
  [0.48, 1.04, 0.81, 1.88, 0.27, 0.39],
] as const;

function field(count: number) {
  let seed = 12019;
  return Float32Array.from({ length: count * 3 }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 4294967296) * 6;
  });
}

type Atmosphere = {
  time: IUniform<number>;
  night: IUniform<number>;
  cirrus: IUniform<Texture>;
};

export function Weather({
  small,
  uniforms,
}: {
  small: boolean;
  uniforms: Atmosphere;
}) {
  const dpr = useThree((state) => state.viewport.dpr);
  const positions = useMemo(() => field(small ? 7300 : 13500), [small]);
  const snow = useMemo(
    () => ({ time: uniforms.time, ratio: { value: dpr } }),
    [uniforms, dpr],
  );
  const fog = useMemo(
    () =>
      banks.map((bank, i) => ({
        time: uniforms.time,
        night: uniforms.night,
        cirrus: uniforms.cirrus,
        seed: { value: 0.357 * i },
        strength: { value: bank[5] },
      })),
    [uniforms],
  );
  return (
    <>
      {banks.map(([x, y, z, w, h], i) => (
        <mesh key={i} position={[x, y, z]} frustumCulled={false}>
          <planeGeometry args={[w, h]} />
          <shaderMaterial
            transparent
            depthWrite={false}
            uniforms={fog[i]}
            vertexShader={mistVertex}
            fragmentShader={mistFragment}
          />
        </mesh>
      ))}
      <points frustumCulled={false} renderOrder={2}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <shaderMaterial
          transparent
          depthWrite={false}
          uniforms={snow}
          vertexShader={flakesVertex}
          fragmentShader={flakesFragment}
        />
      </points>
    </>
  );
}
