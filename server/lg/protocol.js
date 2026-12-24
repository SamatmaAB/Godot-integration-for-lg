const id = (s) =>
  typeof s === 'string' && /^[A-Za-z0-9_-]{1,48}$/.test(s) && !(s in Object.prototype);
const integer = (v) => Number.isSafeInteger(v) && v >= 0;
const scalar = (v) =>
  typeof v === 'boolean' || Number.isFinite(v) || (typeof v === 'string' && v.length <= 128);
const record = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const keys = (v, allowed) => record(v) && Object.keys(v).every((k) => allowed.includes(k));
const props = (v) =>
  record(v) &&
  Object.keys(v).length <= 32 &&
  Object.entries(v).every(([k, x]) => id(k) && scalar(x));
const vector = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite);
const transform = (v) =>
  vector(v, 10) &&
  Math.abs(Math.hypot(...v.slice(3, 7)) - 1) < 0.005 &&
  v.slice(7).every((x) => x > 0);
const entity = (e) =>
  keys(e, ['id', 'prefab', 'pose', 'props', 'linear', 'angular', 'clip', 'cursor']) &&
  id(e.id) &&
  id(e.prefab) &&
  transform(e.pose) &&
  props(e.props) &&
  (e.linear === undefined || vector(e.linear, 3)) &&
  (e.angular === undefined || vector(e.angular, 3)) &&
  (e.clip === undefined
    ? e.cursor === undefined
    : id(e.clip) && Number.isFinite(e.cursor) && e.cursor >= 0);

export function validFrame(f, session, previous) {
  if (
    !keys(f, ['v', 'session', 'epoch', 'tick', 'time', 'scene', 'entities', 'camera', 'props']) ||
    f.v !== 1 ||
    f.session !== session ||
    !integer(f.tick) ||
    !integer(f.epoch) ||
    !Number.isFinite(f.time) ||
    !id(f.scene) ||
    !props(f.props) ||
    !transform(f.camera) ||
    !Array.isArray(f.entities) ||
    f.entities.length > 256 ||
    !f.entities.every(entity) ||
    new Set(f.entities.map((e) => e.id)).size !== f.entities.length
  )
    return false;
  if (!previous) return true;
  if (f.time <= previous.time || f.epoch < previous.epoch) return false;
  if (f.epoch > previous.epoch) return true;
  return f.scene === previous.scene && f.tick > previous.tick;
}

export function validEvent(e, session, frame, sequence) {
  return (
    !!frame &&
    keys(e, ['v', 'session', 'epoch', 'tick', 'seq', 'kind', 'props']) &&
    e.v === 1 &&
    e.session === session &&
    e.epoch === frame.epoch &&
    e.tick === frame.tick &&
    integer(e.seq) &&
    e.seq > sequence &&
    id(e.kind) &&
    props(e.props)
  );
}

export function validInput(p, session, now, last) {
  return (
    keys(p, ['session', 'seq', 'time', 'axis', 'held', 'press']) &&
    p.session === session &&
    integer(p.seq) &&
    p.seq > last &&
    Number.isFinite(p.time) &&
    Math.abs(now - p.time) < 350 &&
    vector(p.axis, 2) &&
    p.axis.every((x) => Math.abs(x) <= 1) &&
    [p.held, p.press].every((list) => Array.isArray(list) && list.length <= 12 && list.every(id))
  );
}

export function rateLimit(limit) {
  let tokens = limit;
  let then = performance.now();
  return () => {
    const now = performance.now();
    tokens = Math.min(limit, tokens + (limit * (now - then)) / 1000);
    then = now;
    if (tokens < 1) return false;
    tokens -= 1;
    return true;
  };
}
