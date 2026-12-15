export const route = [
  {
    id: "about",
    topic: "",
    label: "heroOverview",
    title: "summitTitle",
    text: "summitLead",
    eye: [3.65, 1.53, 4.65],
    look: [0.18, 0.73, -0.1],
  },
  {
    id: "services-membership",
    topic: "assets",
    label: "heroAssets",
    title: "assetTitle",
    text: "assetSummary",
    eye: [3.18, 1.51, 3.04],
    look: [0.15, 0.81, -0.12],
  },
  {
    id: "services-membership",
    topic: "tracing",
    label: "heroInvestigations",
    title: "traceTitle",
    text: "traceSummary",
    eye: [2.62, 1.61, 1.7],
    look: [0.09, 0.94, -0.05],
  },
  {
    id: "services-membership",
    topic: "risk",
    label: "heroSecurity",
    title: "riskTitle",
    text: "riskSummary",
    eye: [1.86, 1.78, 0.58],
    look: [0.02, 1.13, 0.02],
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

// Ease from the rendered position, including when a second selection interrupts a move.
export function cameraProgress(start: number, end: number, elapsed: number) {
  const duration = 0.54 + 0.12 * Math.min(3, Math.abs(end - start));
  const t = Math.min(1, Math.max(0, elapsed / duration));
  return start + (end - start) * t * t * (3 - 2 * t);
}
