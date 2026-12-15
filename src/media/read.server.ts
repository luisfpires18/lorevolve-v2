// Keeps at most `limit` bytes, whatever length the request declared, so memory use is bounded.
// The rest of an oversized body is read and dropped: answering mid-body breaks some proxies.
export async function readUpTo(body: ReadableStream<Uint8Array> | null, limit: number) {
  const bytes = new Uint8Array(limit);
  const reader = body?.getReader();
  let size = 0;
  for (let part = await reader?.read(); part && !part.done; part = await reader?.read()) {
    if (size + part.value.byteLength <= limit) bytes.set(part.value, size);
    size += part.value.byteLength;
  }
  return size > limit ? null : bytes.subarray(0, size);
}
