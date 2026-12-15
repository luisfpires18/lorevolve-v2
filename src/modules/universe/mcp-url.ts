export function mcpUrl(name: string, id: string) {
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'universe';
  return '/mcp/' + slug + '-' + id;
}
