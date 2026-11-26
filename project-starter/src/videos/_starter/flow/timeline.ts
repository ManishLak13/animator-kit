// Flights and dissolve layering (references/CAMERA_FLOW.md 4a + 4d). Tested on the flowtest sandbox, 2026-11-08.
//
// FLIGHTS replace the old SHOTS table: one entry per place, 3-8 s, back to back (b of one = a of the next), ids 1..n in
// order. XFADE[id] = n dissolves INTO flight `id` over n frames centred on its `a` (6-10; 10-12 for a sky bridge).
//
// Usage:
//   const tl = makeTimeline(FLIGHTS, { 2: 8, 3: 8 });
//   tl.flightAt(f)  the flight that owns frame f
//   tl.layersAt(f)  what to draw: [{id, alpha}] or, during a dissolve, [outgoing at alpha 1, incoming on top fading in]
//
// Layer order matters. The outgoing flight stays fully opaque UNDERNEATH and the incoming one fades in on top. Two
// half-transparent layers would let the page background show through mid-dissolve and dip the brightness.
// During a dissolve the outgoing flight is evaluated past its own `b`, and the incoming one before its own `a`, so both
// cameras must still be moving there (KC carriers run on signed time, so they already are).

export type Flight = { id: number; a: number; b: number };
export type Layer = { id: number; alpha: number };

export const makeTimeline = <F extends Flight>(flights: F[], xfade: Record<number, number> = {}) => {
  flights.forEach((s, i) => {
    if (s.id !== i + 1) throw new Error(`flight ids must run 1..n in order (got ${s.id} at index ${i})`);
    if (i && flights[i - 1].b !== s.a) throw new Error(`flight ${s.id} starts at ${s.a}, but flight ${s.id - 1} ends at ${flights[i - 1].b}`);
  });
  for (const [id, n] of Object.entries(xfade)) if (Number(id) < 2 || Number(id) > flights.length || n < 2) throw new Error(`bad XFADE ${id}: ${n}`);
  const flightAt = (f: number): F => flights.find((s) => f >= s.a && f < s.b) ?? flights[flights.length - 1];
  const layersAt = (f: number): Layer[] => {
    for (const s of flights) {
      const n = xfade[s.id];
      if (n && f >= s.a - n / 2 && f < s.a + n / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - n / 2) + 1) / (n + 1) }];
    }
    return [{ id: flightAt(f).id, alpha: 1 }];
  };
  return { flights, xfade, flightAt, layersAt, total: flights[flights.length - 1].b };
};
export type Timeline<F extends Flight = Flight> = ReturnType<typeof makeTimeline<F>>;
