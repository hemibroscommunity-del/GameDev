import {timeLimit} from '../retryLooks.js'

// v2.3.7529: bound the complete read, including the body, by the owning
// request. Retry a transient failure once. A retired page never retries.
export async function readBytes(path, signal) {
  for (let attempt = 0; ; attempt++) {
    signal?.throwIfAborted()
    const ctl = new AbortController()
    const cancel = () => ctl.abort()
    signal?.addEventListener('abort', cancel, {once:true})
    try {
      const bytes = await timeLimit(fetch(path, {
        credentials:'same-origin', redirect:'error', signal:ctl.signal,
        cache:attempt ? 'reload' : 'default'
      }).then(response => {
        if (!response.ok) throw Error('art response')
        return response.arrayBuffer()
      }), 8500)
      signal?.throwIfAborted()
      return bytes
    } catch (error) {
      if (attempt || signal?.aborted) throw error
    } finally {
      ctl.abort()
      signal?.removeEventListener('abort', cancel)
    }
  }
}
