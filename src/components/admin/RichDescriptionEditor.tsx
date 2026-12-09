'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Heading2,
  List,
  ListOrdered,
  Square,
  Strikethrough,
  Underline,
} from 'lucide-react';

interface RichDescriptionEditorProps {
  label: string;
  required?: boolean;
  value: string;
  onChange: (nextValue: string) => void;
  maxLength?: number;
  rows?: number;
  placeholder?: string;
}

function appendInlineNodesFromTokens(parent: HTMLElement, text: string) {
  const tokenRegex = /(~~[^~]+~~|__[^_]+__|\*\*[^*]+\*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
    }
    const token = match[0];
    const inner = token.slice(2, -2);
    if (token.startsWith('~~')) {
      const del = document.createElement('s');
      del.appendChild(document.createTextNode(inner));
      parent.appendChild(del);
    } else if (token.startsWith('__')) {
      const u = document.createElement('u');
      u.appendChild(document.createTextNode(inner));
      parent.appendChild(u);
    } else if (token.startsWith('**')) {
      const b = document.createElement('strong');
      b.appendChild(document.createTextNode(inner));
      parent.appendChild(b);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parent.appendChild(document.createTextNode(text.slice(lastIndex)));
  }
}

function populateDomFromSafeText(root: HTMLElement, text: string) {
  while (root.firstChild) {
    root.removeChild(root.firstChild);
  }
  if (!text) return;

  const lines = text.replace(/\r\n/g, '\n').split('\n');
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const h4 = document.createElement('h4');
      appendInlineNodesFromTokens(h4, headingMatch[2]);
      root.appendChild(h4);
      i++;
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const ol = document.createElement('ol');
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const li = document.createElement('li');
        appendInlineNodesFromTokens(li, lines[i].trim().replace(/^\d+\.\s+/, ''));
        ol.appendChild(li);
        i++;
      }
      root.appendChild(ol);
      continue;
    }

    if (/^[▪■]\s+/.test(trimmed)) {
      const ul = document.createElement('ul');
      ul.setAttribute('data-list-style', 'square');
      while (i < lines.length && /^[▪■]\s+/.test(lines[i].trim())) {
        const li = document.createElement('li');
        appendInlineNodesFromTokens(li, lines[i].trim().replace(/^[▪■]\s+/, ''));
        ul.appendChild(li);
        i++;
      }
      root.appendChild(ul);
      continue;
    }

    if (/^[-•]\s+/.test(trimmed)) {
      const ul = document.createElement('ul');
      while (i < lines.length && /^[-•]\s+/.test(lines[i].trim())) {
        const li = document.createElement('li');
        appendInlineNodesFromTokens(li, lines[i].trim().replace(/^[-•]\s+/, ''));
        ul.appendChild(li);
        i++;
      }
      root.appendChild(ul);
      continue;
    }

    const p = document.createElement('p');
    appendInlineNodesFromTokens(p, trimmed);
    root.appendChild(p);
    i++;
  }
}

function serializeInlineNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent || '').replace(/[<>]/g, '');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  if (tag === 'br') return '';

  const inner = Array.from(el.childNodes).map(serializeInlineNode).join('');
  if (!inner) return '';

  const textDec = (el.style?.textDecorationLine || el.style?.textDecoration || '').toLowerCase();
  if (tag === 's' || tag === 'strike' || tag === 'del' || textDec.includes('line-through')) {
    return `~~${inner}~~`;
  }
  if (tag === 'u' || textDec.includes('underline')) {
    return `__${inner}__`;
  }
  if (tag === 'b' || tag === 'strong') {
    return `**${inner}**`;
  }
  return inner;
}

function serializeBlockList(nodes: NodeListOf<ChildNode> | ChildNode[], lines: string[]) {
  Array.from(nodes).forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = (node.textContent || '').replace(/[<>]/g, '').trim();
      if (txt) lines.push(txt);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (/^h[1-6]$/.test(tag)) {
      const txt = Array.from(el.childNodes).map(serializeInlineNode).join('').trim();
      if (txt) lines.push(`# ${txt}`);
      return;
    }

    if (tag === 'ol') {
      let idx = 1;
      Array.from(el.children).forEach((child) => {
        if (child.tagName.toLowerCase() === 'li') {
          const txt = Array.from(child.childNodes).map(serializeInlineNode).join('').trim();
          if (txt) {
            lines.push(`${idx}. ${txt}`);
            idx++;
          }
        }
      });
      return;
    }

    if (tag === 'ul') {
      const isSquare = el.getAttribute('data-list-style') === 'square';
      const marker = isSquare ? '▪' : '-';
      Array.from(el.children).forEach((child) => {
        if (child.tagName.toLowerCase() === 'li') {
          const txt = Array.from(child.childNodes).map(serializeInlineNode).join('').trim();
          if (txt) lines.push(`${marker} ${txt}`);
        }
      });
      return;
    }

    const hasNestedBlocks = Array.from(el.children).some((c) =>
      ['div', 'p', 'ol', 'ul', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(
        c.tagName.toLowerCase()
      )
    );
    if (hasNestedBlocks) {
      serializeBlockList(el.childNodes, lines);
      return;
    }

    const txt = Array.from(el.childNodes).map(serializeInlineNode).join('').trim();
    if (txt) lines.push(txt);
  });
}

function serializeDomToSafeText(root: HTMLElement): string {
  const lines: string[] = [];
  serializeBlockList(root.childNodes, lines);
  return lines.join('\n');
}

function findAncestorTag(node: Node | null, stopAt: HTMLElement, tags: string[]): HTMLElement | null {
  let curr: Node | null = node;
  while (curr && curr !== stopAt) {
    if (curr.nodeType === Node.ELEMENT_NODE) {
      const el = curr as HTMLElement;
      if (tags.includes(el.tagName.toLowerCase())) return el;
    }
    curr = curr.parentNode;
  }
  return null;
}

export function RichDescriptionEditor({
  label,
  required = false,
  value,
  onChange,
  maxLength = 2000,
  rows = 5,
  placeholder = 'اكتب التفاصيل هنا مباشرة...',
}: RichDescriptionEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastSerializedRef = useRef<string>(value);

  const [activeFormats, setActiveFormats] = useState({
    heading: false,
    ordered: false,
    bullet: false,
    square: false,
    strike: false,
    underline: false,
  });

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value !== lastSerializedRef.current || (!el.textContent && value)) {
      populateDomFromSafeText(el, value);
      lastSerializedRef.current = value;
    }
  }, [value]);

  const refreshActiveFormats = useCallback(() => {
    const root = editorRef.current;
    if (!root) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !root.contains(sel.anchorNode)) return;

    const anchor = sel.anchorNode;
    const ulEl = findAncestorTag(anchor, root, ['ul']);
    const olEl = findAncestorTag(anchor, root, ['ol']);
    const headingEl = findAncestorTag(anchor, root, ['h1', 'h2', 'h3', 'h4']);
    const isSquare = Boolean(ulEl && ulEl.getAttribute('data-list-style') === 'square');

    let strike = false;
    let underline = false;
    try {
      strike = document.queryCommandState('strikeThrough');
      underline = document.queryCommandState('underline');
    } catch {
      // ignore if unsupported
    }

    setActiveFormats({
      heading: Boolean(headingEl),
      ordered: Boolean(olEl),
      bullet: Boolean(ulEl && !isSquare),
      square: isSquare,
      strike,
      underline,
    });
  }, []);

  useEffect(() => {
    document.addEventListener('selectionchange', refreshActiveFormats);
    return () => document.removeEventListener('selectionchange', refreshActiveFormats);
  }, [refreshActiveFormats]);

  const syncValueFromDom = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const serialized = serializeDomToSafeText(el).slice(0, maxLength);
    lastSerializedRef.current = serialized;
    onChange(serialized);
    refreshActiveFormats();
  }, [maxLength, onChange, refreshActiveFormats]);

  const focusEditor = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
  };

  const handleHeadingToggle = () => {
    focusEditor();
    const root = editorRef.current;
    if (!root) return;
    const sel = window.getSelection();
    const inHeading = sel?.anchorNode
      ? Boolean(findAncestorTag(sel.anchorNode, root, ['h1', 'h2', 'h3', 'h4']))
      : false;
    document.execCommand('formatBlock', false, inHeading ? 'p' : 'h4');
    syncValueFromDom();
  };

  const handleOrderedList = () => {
    focusEditor();
    document.execCommand('insertOrderedList');
    syncValueFromDom();
  };

  const handleBulletList = (square: boolean) => {
    focusEditor();
    const root = editorRef.current;
    if (!root) return;

    const sel = window.getSelection();
    const existingUl = sel?.anchorNode ? findAncestorTag(sel.anchorNode, root, ['ul']) : null;

    if (existingUl) {
      const currentlySquare = existingUl.getAttribute('data-list-style') === 'square';
      if (currentlySquare !== square) {
        // Switch disc <-> square directly without exiting the list
        if (square) {
          existingUl.setAttribute('data-list-style', 'square');
        } else {
          existingUl.removeAttribute('data-list-style');
        }
        syncValueFromDom();
        return;
      }
    }

    document.execCommand('insertUnorderedList');

    // Mark newly created <ul> if square was requested
    const afterSel = window.getSelection();
    const activeUl = afterSel?.anchorNode ? findAncestorTag(afterSel.anchorNode, root, ['ul']) : null;
    if (activeUl) {
      if (square) {
        activeUl.setAttribute('data-list-style', 'square');
      } else {
        activeUl.removeAttribute('data-list-style');
      }
    }
    syncValueFromDom();
  };

  const handleInlineCommand = (cmd: 'strikeThrough' | 'underline') => {
    focusEditor();
    document.execCommand(cmd);
    syncValueFromDom();
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const plain = e.clipboardData.getData('text/plain');
    if (plain) {
      document.execCommand('insertText', false, plain);
      syncValueFromDom();
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-flow-ink">
        {label} {required && <span className="text-flow-danger">*</span>}
      </label>

      <div className="border border-flow-border rounded-xl overflow-hidden bg-flow-canvas focus-within:border-flow-accent transition-colors relative">
        {/* Hidden required validity check for native form submit */}
        {required && (
          <input
            type="text"
            required
            value={value.trim() ? 'ok' : ''}
            onChange={() => {}}
            tabIndex={-1}
            aria-hidden="true"
            className="sr-only"
          />
        )}

        {/* Live Formatting Toolbar */}
        <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 bg-flow-surface border-b border-flow-border">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              handleHeadingToggle();
            }}
            title="عمل عنوان"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 border rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              activeFormats.heading
                ? 'bg-flow-accent text-white border-flow-accent'
                : 'bg-flow-card border-flow-border text-flow-ink hover:border-flow-accent'
            }`}
          >
            <Heading2 className="w-3.5 h-3.5" />
            <span>عنوان</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              handleOrderedList();
            }}
            title="قائمة مرقمة"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 border rounded-md text-xs font-medium transition-colors cursor-pointer ${
              activeFormats.ordered
                ? 'bg-flow-accent text-white border-flow-accent'
                : 'bg-flow-card border-flow-border text-flow-ink hover:border-flow-accent'
            }`}
          >
            <ListOrdered className="w-3.5 h-3.5" />
            <span>قائمة مرقمة</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              handleBulletList(false);
            }}
            title="قائمة منقطة"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 border rounded-md text-xs font-medium transition-colors cursor-pointer ${
              activeFormats.bullet
                ? 'bg-flow-accent text-white border-flow-accent'
                : 'bg-flow-card border-flow-border text-flow-ink hover:border-flow-accent'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>قائمة منقطة</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              handleBulletList(true);
            }}
            title="قائمة مربعة"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 border rounded-md text-xs font-medium transition-colors cursor-pointer ${
              activeFormats.square
                ? 'bg-flow-accent text-white border-flow-accent'
                : 'bg-flow-card border-flow-border text-flow-ink hover:border-flow-accent'
            }`}
          >
            <Square className="w-3 h-3" />
            <span>قائمة مربعة</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              handleInlineCommand('strikeThrough');
            }}
            title="خط في الكلام"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 border rounded-md text-xs font-medium transition-colors cursor-pointer ${
              activeFormats.strike
                ? 'bg-flow-accent text-white border-flow-accent'
                : 'bg-flow-card border-flow-border text-flow-ink hover:border-flow-accent'
            }`}
          >
            <Strikethrough className="w-3.5 h-3.5" />
            <span>خط في الكلام</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              handleInlineCommand('underline');
            }}
            title="خط تحت الكلام"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 border rounded-md text-xs font-medium transition-colors cursor-pointer ${
              activeFormats.underline
                ? 'bg-flow-accent text-white border-flow-accent'
                : 'bg-flow-card border-flow-border text-flow-ink hover:border-flow-accent'
            }`}
          >
            <Underline className="w-3.5 h-3.5" />
            <span>خط تحته</span>
          </button>
        </div>

        {/* Direct Live WYSIWYG Editable Canvas */}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          dir="rtl"
          role="textbox"
          aria-multiline="true"
          aria-label={label}
          data-placeholder={placeholder}
          onInput={syncValueFromDom}
          onBlur={syncValueFromDom}
          onKeyUp={refreshActiveFormats}
          onMouseUp={refreshActiveFormats}
          onPaste={handlePaste}
          className="flow-rich-editor w-full min-h-[140px] px-4 py-3 text-sm text-flow-ink leading-relaxed focus:outline-none bg-flow-card"
        />
      </div>
    </div>
  );
}
