/**
 * Browser stand-in for Node builtins that the editor overlay's Payload
 * dependency checker imports (`fs`, `module`). `url` is a sibling stub:
 * turbopack-url-stub.ts. The real modules stay on the server.
 * Nothing here is called on a public page. The overlay loads only after the
 * editor gate, but Turbopack still compiles that chunk.
 */
const unused = () => undefined

export const promises = {
  realpath: unused,
}

export function createRequire() {
  return unused
}

export default {
  realpathSync: unused,
  promises,
}
