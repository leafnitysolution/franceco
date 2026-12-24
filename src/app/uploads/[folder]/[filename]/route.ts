import { NextRequest, NextResponse } from 'next/server';
import { open, stat } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

const MIME_MAP: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.m4v': 'video/x-m4v',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
};

const ALLOWED_FOLDERS = new Set(['reviews', 'routes', 'hero', 'blogs']);

async function readByteRange(filePath: string, start: number, end: number): Promise<Buffer> {
  const length = end - start + 1;
  const handle = await open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(length);
    await handle.read(buffer, 0, length, start);
    return buffer;
  } finally {
    await handle.close();
  }
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ folder: string; filename: string }> }
) {
  try {
    const { folder, filename } = await context.params;

    const cleanFolder = folder.toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!ALLOWED_FOLDERS.has(cleanFolder)) {
      return new NextResponse('Not Found', { status: 404 });
    }

    const cleanFilename = path.basename(filename);
    if (!cleanFilename || cleanFilename === '.' || cleanFilename === '..') {
      return new NextResponse('Not Found', { status: 404 });
    }

    const ext = path.extname(cleanFilename).toLowerCase();
    const contentType = MIME_MAP[ext] || 'application/octet-stream';

    const primaryBase = path.resolve(process.cwd(), 'public', 'uploads', cleanFolder);
    const standaloneBase = path.resolve(process.cwd(), '.next', 'standalone', 'public', 'uploads', cleanFolder);
    const primaryPath = path.resolve(primaryBase, cleanFilename);
    const standalonePath = path.resolve(standaloneBase, cleanFilename);

    let targetPath: string | null = null;
    if (primaryPath.startsWith(primaryBase + path.sep) && existsSync(primaryPath)) {
      targetPath = primaryPath;
    } else if (standalonePath.startsWith(standaloneBase + path.sep) && existsSync(standalonePath)) {
      targetPath = standalonePath;
    }

    if (!targetPath) {
      return new NextResponse('File Not Found', { status: 404 });
    }

    const fileStat = await stat(targetPath);
    const totalSize = fileStat.size;
    const rangeHeader = req.headers.get('range');

    if (rangeHeader && rangeHeader.startsWith('bytes=') && totalSize > 0) {
      const [startRaw, endRaw] = rangeHeader.replace('bytes=', '').split('-');
      let start = startRaw ? parseInt(startRaw, 10) : 0;
      let end = endRaw ? parseInt(endRaw, 10) : totalSize - 1;
      if (!startRaw && endRaw) {
        const suffixLen = parseInt(endRaw, 10);
        start = Math.max(0, totalSize - (isNaN(suffixLen) ? 0 : suffixLen));
        end = totalSize - 1;
      }
      end = Math.min(totalSize - 1, isNaN(end) ? totalSize - 1 : end);

      if (isNaN(start) || start < 0 || start >= totalSize || end < start) {
        return new NextResponse('Range Not Satisfiable', {
          status: 416,
          headers: { 'Content-Range': `bytes */${totalSize}` },
        });
      }

      const chunk = await readByteRange(targetPath, start, end);
      return new Response(new Uint8Array(chunk), {
        status: 206,
        headers: {
          'Content-Type': contentType,
          'Content-Range': `bytes ${start}-${end}/${totalSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': String(chunk.length),
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    }

    const fullBuffer = await readByteRange(targetPath, 0, Math.max(0, totalSize - 1));
    return new Response(new Uint8Array(fullBuffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Content-Length': String(totalSize),
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (err) {
    console.error('Dynamic media serve error:', err);
    return new NextResponse('Internal Error', { status: 500 });
  }
}
