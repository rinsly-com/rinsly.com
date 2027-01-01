declare module '@open-next/worker' {
  const worker: {
    fetch(request: Request, env: unknown, ctx: unknown): Promise<Response>
  }
  export default worker
  export const DOQueueHandler: unknown
  export const DOShardedTagCache: unknown
  export const BucketCachePurge: unknown
}
