export const route = [
  {
    id: "about",
    title: "summitTitle",
    text: "summitLead",
    eye: [3.65, 1.53, 4.65],
    look: [0.18, 0.73, -0.1],
  },
  {
    id: "services-membership",
    title: "assetTitle",
    text: "assetSummary",
    eye: [3.06, 1.41, 2.45],
    look: [0.15, 0.81, -0.12],
  },
  {
    id: "working-groups",
    title: "traceTitle",
    text: "traceSummary",
    eye: [2.41, 1.53, 0.88],
    look: [0.09, 0.94, -0.05],
  },
  {
    id: "team",
    title: "riskTitle",
    text: "riskSummary",
    eye: [1.32, 1.76, -0.3],
    look: [0.02, 1.27, 0.02],
  },
] as const;

export function cameraAt(progress: number) {
  const pos = Math.max(0, Math.min(route.length - 1, progress));
  const i = Math.min(Math.floor(pos), route.length - 2);
  const part = pos - i;
  const a = route[i];
  const b = route[i + 1];
  function mix(start: readonly number[], end: readonly number[]) {
    return start.map((value, j) => value + (end[j] - value) * part) as [
      number,
      number,
      number,
    ];
  }
  return { eye: mix(a.eye, b.eye), look: mix(a.look, b.look) };
}
