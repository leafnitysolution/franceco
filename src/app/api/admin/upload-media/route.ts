import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { writeFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

const IMAGE_MIME_EXT: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/jpg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'image/gif': ['.gif'],
};

const VIDEO_MIME_EXT: Record<string, string[]> = {
  'video/mp4': ['.mp4', '.m4v'],
  'video/x-m4v': ['.m4v', '.mp4'],
  'video/webm': ['.webm'],
  'video/quicktime': ['.mov'],
};

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

function matchesMagicBytes(ext: string, buf: Buffer): boolean {
  if (buf.length < 12) return false;

  if (ext === '.jpg' || ext === '.jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === '.png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (ext === '.gif') {
    const header = buf.subarray(0, 6).toString('ascii');
    return header === 'GIF87a' || header === 'GIF89a';
  }
  if (ext === '.webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (ext === '.webm') {
    return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
  }
  if (ext === '.mp4' || ext === '.m4v' || ext === '.mov') {
    const boxType = buf.subarray(4, 8).toString('ascii');
    return ['ftyp', 'moov', 'mdat', 'wide', 'free', 'pnot'].includes(boxType);
  }
  return false;
}

export async function POST(req: NextRequest) {
  try {
    const isAdmin = await getAdminSession();
    if (!isAdmin) {
      return NextResponse.json({ error: 'Unauthorized: Admin authentication required.' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const requestedFolder = ((formData.get('folder') as string) || 'blogs').toLowerCase();
    const folder = ['blogs', 'routes', 'hero'].includes(requestedFolder) ? requestedFolder : 'blogs';

    if (!file) {
      return NextResponse.json({ error: 'No media file provided.' }, { status: 400 });
    }

    const mime = file.type.toLowerCase();
    const rawExt = path.extname(file.name).toLowerCase();
    const isImage = Boolean(IMAGE_MIME_EXT[mime]);
    const isVideo = Boolean(VIDEO_MIME_EXT[mime]);

    if (!isImage && !isVideo) {
      return NextResponse.json(
        { error: 'Invalid file format. Allowed photos: JPG, PNG, WEBP, GIF. Allowed videos: MP4, WEBM, MOV.' },
        { status: 400 }
      );
    }

    const allowedExts = isImage ? IMAGE_MIME_EXT[mime] : VIDEO_MIME_EXT[mime];
    const cleanExt = allowedExts.includes(rawExt) ? rawExt : allowedExts[0];
    const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;

    if (file.size > maxBytes) {
      return NextResponse.json(
        { error: `File size exceeds ${isVideo ? '50MB video' : '10MB photo'} limit.` },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (!matchesMagicBytes(cleanExt, buffer)) {
      return NextResponse.json(
        { error: 'File contents do not match the declared media type.' },
        { status: 400 }
      );
    }

    const sanitizedBase = file.name
      .replace(rawExt, '')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_')
      .slice(0, 30);
    const uniqueName = `${folder}_${sanitizedBase || 'media'}_${Date.now()}${cleanExt}`;

    // Primary persistent storage inside public/uploads/<folder> (excluded from git overwrite)
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', folder);
    await mkdir(uploadDir, { recursive: true });
    await writeFile(path.join(uploadDir, uniqueName), buffer);

    // Mirror to standalone public uploads if present
    const standaloneRoot = path.join(process.cwd(), '.next', 'standalone');
    if (existsSync(standaloneRoot)) {
      try {
        const standaloneDir = path.join(standaloneRoot, 'public', 'uploads', folder);
        await mkdir(standaloneDir, { recursive: true });
        await writeFile(path.join(standaloneDir, uniqueName), buffer);
      } catch (mirrorErr) {
        console.warn('Standalone media mirror warning:', mirrorErr);
      }
    }

    return NextResponse.json({
      success: true,
      url: `/uploads/${folder}/${uniqueName}`,
      mediaType: isVideo ? 'video' : 'image',
    });
  } catch (err: any) {
    console.error('Media upload error:', err);
    return NextResponse.json({ error: err?.message || 'Media upload failed.' }, { status: 500 });
  }
}
