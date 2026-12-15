import { mcpHandler } from '../../../modules/universe/server';

export async function POST(request: Request, { params }: { params: Promise<{ link: string }> }) {
  return mcpHandler(request, (await params).link);
}

export function GET() {
  return new Response(null, { status: 405, headers: { Allow: 'POST' } });
}
