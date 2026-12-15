import { Weather } from "./Weather";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Color,
  PerspectiveCamera,
  RepeatWrapping,
  TextureLoader,
  Vector3,
} from "three";
import { cameraAt, cameraProgress } from "@/lib/climb";
import { buildTerrain, fetchTerrain } from "@/lib/terrain";
import { buildTrail, revealTrail } from "@/lib/trail";

type MountainProps = {
  step: number;
  dark: boolean;
  onReady: () => void;
  onLost: () => void;
};

const vertex = `
varying vec3 world;
varying vec3 surfaceNormal;
void main() {
  world = (modelMatrix * vec4(position, 1.)).xyz;
  surfaceNormal = normal;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
}`;

const fragment = `
uniform sampler2D surface;
uniform sampler2D cirrus;
uniform vec3 air;
uniform float time;
uniform float night;
varying vec3 world;
varying vec3 surfaceNormal;

void main() {
  vec3 n = normalize(surfaceNormal);
  float rough = texture2D(cirrus, world.xz * 1.5).r;
  float aspect = smoothstep(.5,.91,n.y + .15 * rough);
  float frost = smoothstep(-.4,.15,world.y) * aspect;
  float diffuse = max(dot(n,normalize(vec3(.86,.5,-.05))),0.);
  vec3 shadow = mix(vec3(.18,.22,.28),vec3(.115,.155,.21),night);
  vec3 snow = mix(vec3(.75,.8,.86),vec3(.53,.65,.82),night);
  vec3 pale = mix(vec3(.96,.93,.9),vec3(.64,.75,.93),night);
  vec3 rock = mix(shadow,snow,frost*.88)*(.53+.41*diffuse+.15*rough);
  vec2 uv = world.xz / 4.096 + .5;
  vec3 baked = texture2D(surface,uv).rgb;
  vec3 nearRock = shadow * (.47 + baked.r*.88) + snow * baked.r*.72 + pale * baked.g*.74;
  nearRock = mix(nearRock, snow, .12*baked.b);
  float edge = 1.-smoothstep(.41,.498,max(abs(uv.x-.5),abs(uv.y-.5)));
  vec3 color = mix(rock,nearRock,edge);
  float range = distance(cameraPosition,world);
  float haze = 1.-exp(-range*range * mix(.008,.0105,night));
  float cloud = texture2D(cirrus,world.xz*.19 + vec2(time*.013, time*.004)).r;
  float strata = smoothstep(.40,.73,cloud) * exp(-pow(abs(world.y-.13)/.24,2.));
  haze = min(.97, haze + strata*.46);
  // Fade contours before the projected spacing drops below a few pixels.
  float level = world.y * 10.;
  float pixel = max(fwidth(level), .0001);
  float line = abs(fract(level + .5) - .5) / pixel;
  float contour = (1. - smoothstep(.25, 1.05, line)) * (1. - smoothstep(.10,.25,pixel));
  color = mix(color, vec3(.79,.89,.97), contour * .16 * edge);
  color = mix(color,air,haze);
  gl_FragColor = vec4(color,1.);
}`;

function Ridge({
  buffer,
  step,
  dark,
  onReady,
  onLost,
}: MountainProps & { buffer: ArrayBuffer }) {
  const [surface, cirrus] = useLoader(TextureLoader, [
    "/assets/cervin-surface.webp",
    "/assets/cirrus.webp",
  ]);
  const { gl, size, camera, invalidate } = useThree();
  const geometry = useMemo(() => buildTerrain(buffer, 2), [buffer]);
  const trail = useMemo(() => buildTrail(geometry), [geometry]);
  const isSmall = size.width < 840 && size.height > size.width;
  const current = useRef(step === 0 ? -0.4 : step);
  const start = useRef(current.current);
  const startedAt = useRef<number | null>(null);
  const target = useRef(step);
  const hadFrame = useRef(false);
  const reduce = useRef(false);
  const still = useRef(0);
  const drift = useRef(0);
  const phase = useRef(0);
  const position = useMemo(() => new Vector3(), []);
  const focus = useMemo(() => new Vector3(), []);
  const uniforms = useMemo(
    () => ({
      surface: { value: surface },
      cirrus: { value: cirrus },
      air: { value: new Color() },
      time: { value: 0 },
      night: { value: 0 },
    }),
    [surface, cirrus],
  );

  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      reduce.current = media.matches;
      invalidate();
    };
    update();
    media.addEventListener("change", update);
    surface.anisotropy = Math.min(gl.capabilities.getMaxAnisotropy(), 4);
    cirrus.wrapS = cirrus.wrapT = RepeatWrapping;
    cirrus.needsUpdate = true;
    gl.domElement.addEventListener("webglcontextlost", onLost);
    return () => {
      media.removeEventListener("change", update);
      gl.domElement.removeEventListener("webglcontextlost", onLost);
    };
  }, [surface, cirrus, gl, onLost, invalidate]);

  useEffect(() => {
    revealTrail(trail.legs, current.current);
    return () => {
      geometry.dispose();
      for (const leg of trail.legs) {
        leg.guide.dispose();
        leg.completed.dispose();
      }
    };
  }, [geometry, trail]);
  useEffect(() => {
    if (step !== target.current) {
      start.current = current.current;
      startedAt.current = performance.now();
      target.current = step;
    }
    uniforms.night.value = Number(dark);
    if (dark) uniforms.air.value.setRGB(0.106, 0.126, 0.163);
    else uniforms.air.value.setRGB(0.62, 0.69, 0.76);
    invalidate();
  }, [step, dark, uniforms, invalidate]);

  // Keep the selected stage and its trail intact. Wake the demand renderer
  // at a lower rate while drifting, and only while the tab is visible.
  useEffect(() => {
    const wake = () => {
      still.current = performance.now() + 3200;
      if (!document.hidden) invalidate();
    };
    wake();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("wheel", wake, { passive: true });
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    const timer = window.setInterval(
      () => {
        if (!document.hidden && !reduce.current) invalidate();
      },
      isSmall ? 66 : 50,
    );
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("wheel", wake);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, [invalidate, isSmall, step]);

  useFrame((_, delta) => {
    const goal = target.current;
    const dt = Math.min(delta, 0.08);
    const now = performance.now();
    startedAt.current ??= now;
    current.current = reduce.current
      ? goal
      : cameraProgress(start.current, goal, (now - startedAt.current) / 1000);
    const moving = Math.abs(goal - current.current) > 0.0001;
    const idle = !moving && !reduce.current && now >= still.current;
    if (idle) phase.current += dt;
    drift.current = reduce.current
      ? 0
      : idle
        ? Math.min(1, drift.current + dt * 0.55)
        : Math.max(0, drift.current - dt * 1.9);
    const k = drift.current * drift.current * (3 - 2 * drift.current);
    const v = cameraAt(current.current);
    const intro = Math.max(0, -current.current) / 0.4;
    position.set(
      v.eye[0] - 0.14 * intro,
      v.eye[1] + 0.11 * intro,
      v.eye[2] + 0.27 * intro,
    );
    focus.set(...v.look);
    if (k) {
      // Short arc about the same focus, plus a subtle change in distance.
      const angle = k * 0.025 * Math.sin(phase.current * 0.24);
      position.sub(focus);
      const { x, z } = position;
      position.x = x * Math.cos(angle) - z * Math.sin(angle);
      position.z = x * Math.sin(angle) + z * Math.cos(angle);
      position.y += 0.009 * k * Math.sin(phase.current * 0.63);
      position
        .multiplyScalar(1 - k * 0.005 * (1 - Math.cos(phase.current * 0.39)))
        .add(focus);
    }
    if (camera instanceof PerspectiveCamera) {
      camera.position.copy(position);
      camera.fov = isSmall ? 52 : 38;
      camera.filmOffset = isSmall ? 0 : -6.8;
      camera.lookAt(focus);
      camera.updateProjectionMatrix();
    }
    revealTrail(trail.legs, current.current);
    if (!reduce.current && !document.hidden) uniforms.time.value += dt * 0.55;
    gl.domElement.dataset.motion = idle ? "idle" : moving ? "climb" : "still";
    gl.domElement.dataset.rendered = "true";
    gl.domElement.dataset.progress = current.current.toFixed(5);
    if (!hadFrame.current) {
      hadFrame.current = true;
      requestAnimationFrame(onReady);
    }
    if (moving || (!idle && k > 0)) invalidate();
  });
  return (
    <>
      <Weather small={isSmall} uniforms={uniforms} />
      <mesh geometry={geometry}>
        <shaderMaterial
          vertexShader={vertex}
          fragmentShader={fragment}
          uniforms={uniforms}
        />
      </mesh>
      {trail.legs.map(({ guide, completed }, index) => (
        <group key={index}>
          <mesh geometry={guide}>
            <meshBasicMaterial color={dark ? "#c9767c" : "#9d4b52"} />
          </mesh>
          <mesh geometry={completed}>
            <meshBasicMaterial color={dark ? "#ff4a59" : "#e42134"} />
          </mesh>
        </group>
      ))}
      {trail.stops.map((stop, index) => (
        <mesh key={index} position={stop} scale={index === step ? 1.33 : 1}>
          <sphereGeometry args={[0.017, 12, 8]} />
          <meshBasicMaterial color={index <= step ? "#ff3449" : "#f8ccd0"} />
        </mesh>
      ))}
    </>
  );
}

export default function Mountain(props: MountainProps) {
  const [buffer, setBuffer] = useState<ArrayBuffer>();
  useEffect(() => {
    let mounted = true;
    fetchTerrain()
      .then((data) => {
        if (mounted) setBuffer(data);
      })
      .catch(() => {
        if (mounted) props.onLost();
      });
    return () => {
      mounted = false;
    };
  }, [props.onLost]);
  if (!buffer) return null;
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.55]}
      fallback={null}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      camera={{ near: 0.025, far: 55, position: [3.65, 1.53, 4.65] }}
    >
      <Ridge {...props} buffer={buffer} />
    </Canvas>
  );
}
