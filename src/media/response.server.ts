export function pictureResponse(object: R2ObjectBody | null | undefined) {
  if (!object)
    return new Response(null, { status: 404, headers: { 'cache-control': 'private, no-store' } });
  return new Response(object.body, {
    headers: {
      'x-image-crop': object.customMetadata?.crop ?? '',
      'content-type': object.httpMetadata?.contentType ?? 'application/octet-stream',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
      'cross-origin-resource-policy': 'same-origin',
      'content-security-policy': "default-src 'none'; sandbox",
    },
  });
}
