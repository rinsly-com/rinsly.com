import openNextWorker, * as openNextExports from '@open-next/worker'

import { wrapEnvD1 } from './lib/d1ReadTimeout'
import { installCacheTimeout, installFetchTimeout, wrapEnvOutbound } from './lib/outboundTimeout'
import {
  finishRequest,
  logTiming,
  newRequestTiming,
  runWithTiming,
  setStep,
  startWatchdog,
  type RequestTiming,
} from './lib/requestTiming'

export const STREAM_IDLE_TIMEOUT_MS = 5000

type WorkerEnv = Record<string, unknown> & { D1?: object }

type ExecutionContextLike = {
  waitUntil(promise: Promise<unknown>): void
  passThroughOnException(): void
}

type OpenNextWorker = {
  fetch(request: Request, env: WorkerEnv, ctx: ExecutionContextLike): Promise<Response>
} & Record<string, unknown>

const inner = openNextWorker as OpenNextWorker

const forwardedExports = openNextExports as Record<string, unknown>
export const DOQueueHandler = forwardedExports['DOQueueHandler']
export const DOShardedTagCache = forwardedExports['DOShardedTagCache']
export const BucketCachePurge = forwardedExports['BucketCachePurge']

installFetchTimeout()
installCacheTimeout()

function requestId(request: Request): string {
  const ray = request.headers.get('cf-ray')
  if (ray && /^[0-9a-fA-F]{16}(-[A-Z]{3})?$/.test(ray)) return ray
  return crypto.randomUUID()
}

function trackBody(response: Response, timing: RequestTiming): Response {
  if (!response.body) {
    finishRequest(timing, 'no-body')
    return response
  }
  const reader = response.body.getReader()
  let idle: ReturnType<typeof setTimeout> | undefined
  let controllerRef: ReadableStreamDefaultController<Uint8Array> | undefined
  const arm = () => {
    if (idle) clearTimeout(idle)
    idle = setTimeout(() => {
      logTiming({
        kind: 'stream-timeout',
        rid: timing.rid,
        path: timing.path,
        status: timing.status,
        idleMs: STREAM_IDLE_TIMEOUT_MS,
        sinceHeadersMs: timing.headersAt === null ? null : Date.now() - timing.headersAt,
      })
      finishRequest(timing, 'stream-timeout')
      reader.cancel('stream idle timeout').catch(() => {
        return undefined
      })
      try {
        controllerRef?.close()
      } catch {
        // The consumer already cancelled or closed the stream.
      }
    }, STREAM_IDLE_TIMEOUT_MS)
  }
  const stop = () => {
    if (idle) clearTimeout(idle)
  }
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controllerRef = controller
    },
    async pull(controller) {
      controllerRef = controller
      setStep(timing, 'response-stream')
      arm()
      try {
        const chunk = await reader.read()
        if (chunk.done) {
          stop()
          finishRequest(timing, 'end')
          controller.close()
          return
        }
        stop()
        controller.enqueue(chunk.value)
      } catch (error) {
        stop()
        finishRequest(timing, 'cancel')
        controller.error(error)
      }
    },
    cancel(reason) {
      stop()
      finishRequest(timing, 'cancel')
      return reader.cancel(reason)
    },
  })
  return new Response(body, response)
}

const worker = {
  ...inner,
  async fetch(request: Request, env: WorkerEnv, ctx: ExecutionContextLike): Promise<Response> {
    const timing = newRequestTiming(requestId(request), new URL(request.url).pathname)
    startWatchdog(timing)
    return runWithTiming(timing, async () => {
      let response: Response
      try {
        response = await inner.fetch(request, wrapEnvD1(wrapEnvOutbound(env)), ctx)
      } catch (error) {
        finishRequest(timing, 'handler-error')
        throw error
      }
      timing.headersAt = Date.now()
      timing.status = response.status
      setStep(timing, 'response-stream')
      return trackBody(response, timing)
    })
  },
}

export default worker
