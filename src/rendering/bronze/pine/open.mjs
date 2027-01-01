import {readBytes} from '../read.mjs'
const root='/bank/pine-143/'
async function read(file,signal){
  if(!/^(?:pine-motion\.json|upper\.json|charge\.json|(?:0\d|1[0-5])-[0-8]\.pf[tc])$/.test(file))throw Error('Pine file')
  return new Uint8Array(await readBytes(root+file,signal))
}
// Only invoked by the existing authenticated staff lease. These are its two
// required metadata files. Keep heading and charge selection inside tiles().
export async function open(){
  const ctl=new AbortController()
  const once=new Map()
  async function metadata(file){once.set(file,await read(file,ctl.signal))}
  function take(file,signal){
    if(!once.has(file))return read(file,signal)
    const bytes=once.get(file)
    once.delete(file)
    return bytes
  }
  try {
    const [{tiles},{inflate}]=await Promise.all([
      import('./tile.mjs'),import('./inflate.mjs'),
      metadata('pine-motion.json'),metadata('upper.json')
    ])
    // Original SHA and CRC validation precedes use, including upper.json.
    return await tiles(take,data=>inflate(data))
  } finally {
    ctl.abort()
    once.clear()
  }
}
