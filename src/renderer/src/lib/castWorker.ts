import { cast } from './rashiSculpture'

/** Sculpts away from the page, so that nothing stutters meanwhile. */
onmessage = ({ data }: MessageEvent<number>) => {
  const c = cast(data)
  postMessage({ sign: data, cast: c }, { transfer: [c.body, c.gold].flatMap((s) => [s.position.buffer, s.normal.buffer, s.colour.buffer, s.index.buffer]) })
}
