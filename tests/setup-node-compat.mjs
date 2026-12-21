import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const zlib = require('node:zlib')

if (typeof zlib.createZstdDecompress !== 'function') {
  zlib.createZstdDecompress = () => {
    throw new Error('zstd decompression is not supported in this Node version')
  }
}
if (typeof zlib.createZstdCompress !== 'function') {
  zlib.createZstdCompress = () => {
    throw new Error('zstd compression is not supported in this Node version')
  }
}
