'use client';

import { useEffect, useRef, useState } from 'react';
import { getEmbedVideoUrl, isSafeMediaUrl } from '@/lib/blogsShared';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  Quote,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Link as LinkIcon,
  Image as ImageIcon,
  Video,
  Code,
  Loader2,
  X,
  Check,
} from 'lucide-react';

interface RichBlogEditorProps {
  editorKey: string; // Change when loading a different post or resetting editor
  value: string;
  onChange: (html: string) => void;
  onUploadError?: (msg: string) => void;
}

export function RichBlogEditor({
  editorKey,
  value,
  onChange,
  onUploadError,
}: RichBlogEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);

  const [isHtmlMode, setIsHtmlMode] = useState(false);
  const [uploadingInline, setUploadingInline] = useState<'image' | 'video' | null>(null);

  // Small inline popovers instead of browser prompt()
  const [activePopover, setActivePopover] = useState<'LINK' | 'VIDEO_URL' | null>(null);
  const [linkUrl, setLinkUrl] = useState('');
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [inlineCaption, setInlineCaption] = useState('');

  // Sync editor DOM when switching posts / resetting
  useEffect(() => {
    if (!isHtmlMode && editorRef.current) {
      if (editorRef.current.innerHTML !== value) {
        editorRef.current.innerHTML = value || '';
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorKey, isHtmlMode]);

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current) {
      const range = sel.getRangeAt(0);
      if (editorRef.current.contains(range.commonAncestorContainer)) {
        savedRangeRef.current = range.cloneRange();
      }
    }
  };

  const restoreSelection = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

  const emitChange = () => {
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  const runExec = (command: string, commandVal?: string) => {
    if (isHtmlMode) return;
    restoreSelection();
    document.execCommand(command, false, commandVal);
    saveSelection();
    emitChange();
  };

  const insertHtmlAtCursor = (htmlSnippet: string) => {
    if (isHtmlMode) {
      onChange((value || '') + '\n' + htmlSnippet);
      return;
    }
    const el = editorRef.current;
    if (!el) return;
    restoreSelection();
    const ok = document.execCommand('insertHTML', false, htmlSnippet);
    if (!ok) {
      el.innerHTML = `${el.innerHTML}${htmlSnippet}`;
    }
    saveSelection();
    emitChange();
  };

  const escapeAttr = (raw: string) =>
    raw.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const escapeText = (raw: string) =>
    raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const handleInlineUpload = async (file: File, expectedType: 'image' | 'video') => {
    setUploadingInline(expectedType);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'blogs');

      const res = await fetch('/api/admin/upload-media', {
        method: 'POST',
        body: formData,
      });

      if (res.status === 413) {
        onUploadError?.('File exceeds server upload limit. Try a smaller file or increase Nginx client_max_body_size.');
        return;
      }

      const data = await res.json();
      if (!res.ok || !data.success || !data.url) {
        onUploadError?.(data.error || 'Inline media upload failed.');
        return;
      }

      if (data.mediaType === 'image') {
        const cleanAlt = escapeAttr(file.name.replace(/\.[^.]+$/, ''));
        insertHtmlAtCursor(
          `<figure><img src="${escapeAttr(data.url)}" alt="${cleanAlt}" /><figcaption>${cleanAlt}</figcaption></figure><p><br /></p>`
        );
      } else {
        insertHtmlAtCursor(
          `<figure><video src="${escapeAttr(data.url)}" controls playsinline preload="metadata"></video></figure><p><br /></p>`
        );
      }
    } catch {
      onUploadError?.('Network error uploading inline media.');
    } finally {
      setUploadingInline(null);
    }
  };

  const handleInsertLink = () => {
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      setActivePopover(null);
      return;
    }
    const safeUrl =
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('mailto:') ||
      trimmed.startsWith('/')
        ? trimmed
        : `https://${trimmed}`;

    runExec('createLink', safeUrl);
    setLinkUrl('');
    setActivePopover(null);
  };

  const handleInsertVideoUrl = () => {
    const trimmed = videoUrlInput.trim();
    if (!trimmed || !isSafeMediaUrl(trimmed)) {
      onUploadError?.('Please enter a valid https:// YouTube, Vimeo, or MP4 video URL.');
      return;
    }

    const embed = getEmbedVideoUrl(trimmed);
    const captionHtml = inlineCaption.trim()
      ? `<figcaption>${escapeText(inlineCaption.trim())}</figcaption>`
      : '';

    if (embed) {
      insertHtmlAtCursor(
        `<figure><iframe src="${escapeAttr(embed)}" allowfullscreen loading="lazy"></iframe>${captionHtml}</figure><p><br /></p>`
      );
    } else {
      insertHtmlAtCursor(
        `<figure><video src="${escapeAttr(trimmed)}" controls playsinline preload="metadata"></video>${captionHtml}</figure><p><br /></p>`
      );
    }

    setVideoUrlInput('');
    setInlineCaption('');
    setActivePopover(null);
  };

  return (
    <div className="rounded-2xl border border-slate-300 bg-white overflow-hidden focus-within:border-slate-900 transition-colors">
      {/* Toolbar */}
      <div className="bg-slate-50 border-b border-slate-200 p-2 flex flex-wrap items-center gap-1.5">
        {/* Heading / Block Level Selector */}
        <select
          disabled={isHtmlMode}
          aria-label="Text Heading Level"
          defaultValue="p"
          onMouseDown={() => saveSelection()}
          onChange={(e) => {
            const tag = e.target.value;
            if (tag === 'blockquote') {
              runExec('formatBlock', 'blockquote');
            } else {
              runExec('formatBlock', `<${tag}>`);
            }
          }}
          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-none disabled:opacity-40 cursor-pointer"
        >
          <option value="p">Normal Text (P)</option>
          <option value="h1">Heading 1 (H1)</option>
          <option value="h2">Heading 2 (H2)</option>
          <option value="h3">Heading 3 (H3)</option>
          <option value="h4">Heading 4 (H4)</option>
          <option value="h5">Heading 5 (H5)</option>
          <option value="h6">Heading 6 (H6)</option>
          <option value="blockquote">Quote Block</option>
        </select>

        <span className="h-5 w-px bg-slate-300 mx-0.5 hidden sm:inline-block" />

        {/* Text Formatting */}
        <button
          type="button"
          disabled={isHtmlMode}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runExec('bold')}
          title="Bold"
          className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-800 disabled:opacity-40 cursor-pointer"
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={isHtmlMode}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runExec('italic')}
          title="Italic"
          className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-800 disabled:opacity-40 cursor-pointer"
        >
          <Italic className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={isHtmlMode}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runExec('underline')}
          title="Underline"
          className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-800 disabled:opacity-40 cursor-pointer"
        >
          <Underline className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={isHtmlMode}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runExec('strikeThrough')}
          title="Strikethrough"
          className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-800 disabled:opacity-40 cursor-pointer"
        >
          <Strikethrough className="w-4 h-4" />
        </button>

        <span className="h-5 w-px bg-slate-300 mx-0.5 hidden sm:inline-block" />

        {/* Lists & Quote */}
        <button
          type="button"
          disabled={isHtmlMode}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runExec('insertUnorderedList')}
          title="Bullet List"
          className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-800 disabled:opacity-40 cursor-pointer"
        >
          <List className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={isHtmlMode}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runExec('insertOrderedList')}
          title="Numbered List"
          className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-800 disabled:opacity-40 cursor-pointer"
        >
          <ListOrdered className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={isHtmlMode}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runExec('formatBlock', 'blockquote')}
          title="Blockquote"
          className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-800 disabled:opacity-40 cursor-pointer"
        >
          <Quote className="w-4 h-4" />
        </button>

        <span className="h-5 w-px bg-slate-300 mx-0.5 hidden sm:inline-block" />

        {/* Alignment */}
        <button
          type="button"
          disabled={isHtmlMode}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runExec('justifyLeft')}
          title="Align Left"
          className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-800 disabled:opacity-40 cursor-pointer"
        >
          <AlignLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={isHtmlMode}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runExec('justifyCenter')}
          title="Align Center"
          className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-800 disabled:opacity-40 cursor-pointer"
        >
          <AlignCenter className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={isHtmlMode}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runExec('justifyRight')}
          title="Align Right"
          className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-800 disabled:opacity-40 cursor-pointer"
        >
          <AlignRight className="w-4 h-4" />
        </button>

        <span className="h-5 w-px bg-slate-300 mx-0.5 hidden sm:inline-block" />

        {/* Link */}
        <button
          type="button"
          disabled={isHtmlMode}
          onMouseDown={(e) => {
            e.preventDefault();
            saveSelection();
          }}
          onClick={() => setActivePopover((prev) => (prev === 'LINK' ? null : 'LINK'))}
          title="Insert Link"
          className="px-2 py-1 rounded-lg hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
        >
          <LinkIcon className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Link</span>
        </button>

        {/* Inline Photo Upload */}
        <label
          onMouseDown={() => saveSelection()}
          className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          {uploadingInline === 'image' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
          )}
          <span>{uploadingInline === 'image' ? 'Uploading...' : 'Insert Photo'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            disabled={uploadingInline !== null}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleInlineUpload(f, 'image');
              e.target.value = '';
            }}
          />
        </label>

        {/* Inline Video Upload */}
        <label
          onMouseDown={() => saveSelection()}
          className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          {uploadingInline === 'video' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Video className="w-3.5 h-3.5 text-gold-400" />
          )}
          <span>{uploadingInline === 'video' ? 'Uploading...' : 'Insert Video'}</span>
          <input
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            className="hidden"
            disabled={uploadingInline !== null}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleInlineUpload(f, 'video');
              e.target.value = '';
            }}
          />
        </label>

        {/* Embed Video URL */}
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            saveSelection();
          }}
          onClick={() => setActivePopover((prev) => (prev === 'VIDEO_URL' ? null : 'VIDEO_URL'))}
          className="px-2 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
        >
          <Video className="w-3.5 h-3.5" />
          <span className="hidden md:inline">YouTube/URL</span>
        </button>

        {/* HTML Mode Toggle */}
        <button
          type="button"
          onClick={() => setIsHtmlMode((prev) => !prev)}
          className={`ml-auto px-2.5 py-1 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer ${
            isHtmlMode
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Code className="w-3.5 h-3.5" />
          <span>{isHtmlMode ? 'Visual Mode' : 'HTML'}</span>
        </button>
      </div>

      {/* Inline Link Popover */}
      {activePopover === 'LINK' && (
        <div className="bg-amber-50/70 border-b border-amber-200 px-3 py-2 flex flex-wrap items-center gap-2">
          <input
            type="text"
            placeholder="https://... or /book"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleInsertLink();
              }
            }}
            className="flex-1 min-w-[200px] px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900"
          />
          <button
            type="button"
            onClick={handleInsertLink}
            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Apply Link</span>
          </button>
          <button
            type="button"
            onClick={() => setActivePopover(null)}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Inline Video URL Popover */}
      {activePopover === 'VIDEO_URL' && (
        <div className="bg-amber-50/70 border-b border-amber-200 px-3 py-2 flex flex-wrap items-center gap-2">
          <input
            type="url"
            placeholder="Paste YouTube, Vimeo, or direct MP4 URL..."
            value={videoUrlInput}
            onChange={(e) => setVideoUrlInput(e.target.value)}
            className="flex-1 min-w-[220px] px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900"
          />
          <input
            type="text"
            placeholder="Caption (optional)"
            value={inlineCaption}
            onChange={(e) => setInlineCaption(e.target.value)}
            className="w-48 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-900"
          />
          <button
            type="button"
            onClick={handleInsertVideoUrl}
            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Insert Video</span>
          </button>
          <button
            type="button"
            onClick={() => setActivePopover(null)}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Editor Surface */}
      {isHtmlMode ? (
        <textarea
          rows={14}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="<p>Write or edit raw HTML here...</p>"
          className="w-full p-4 font-mono text-xs text-slate-800 bg-slate-950/5 focus:outline-none leading-relaxed"
        />
      ) : (
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={emitChange}
          onKeyUp={saveSelection}
          onMouseUp={saveSelection}
          onBlur={() => {
            saveSelection();
            emitChange();
          }}
          data-placeholder="Start writing your Disneyland Paris or France story here... Place your cursor anywhere and click Insert Photo or Insert Video above to add media inline."
          className="blog-prose min-h-[320px] max-h-[650px] overflow-y-auto p-5 text-slate-800 focus:outline-none"
        />
      )}
    </div>
  );
}
