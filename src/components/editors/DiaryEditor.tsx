import React, { useEffect } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Underline from '@tiptap/extension-underline';
import {
  Bold,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Minus,
  Quote,
  Underline as UnderlineIcon,
} from 'lucide-react';
import { cn } from '../ui';

export const DiaryEditor: React.FC<{
  contentHtml: string;
  placeholder?: string;
  editable?: boolean;
  onChange: (html: string, text: string, wordCount: number) => void;
}> = ({ contentHtml, placeholder = 'Write freely. This page is yours alone…', editable = true, onChange }) => {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Placeholder.configure({ placeholder }),
    ],
    content: contentHtml,
    editable,
    onUpdate: ({ editor: e }) => {
      const html = e.getHTML();
      const text = e.getText().trim();
      const words = text ? text.split(/\s+/).length : 0;
      onChange(html, text, words);
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(editable);
  }, [editor, editable]);

  useEffect(() => {
    if (!editor) return;
    if (contentHtml !== editor.getHTML()) {
      editor.commands.setContent(contentHtml, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentHtml]);

  if (!editor) return null;

  const tools = [
    { icon: Bold, label: 'Bold', active: editor.isActive('bold'), run: () => editor.chain().focus().toggleBold().run() },
    { icon: Italic, label: 'Italic', active: editor.isActive('italic'), run: () => editor.chain().focus().toggleItalic().run() },
    { icon: UnderlineIcon, label: 'Underline', active: editor.isActive('underline'), run: () => editor.chain().focus().toggleUnderline().run() },
    { icon: Heading2, label: 'Heading', active: editor.isActive('heading', { level: 2 }), run: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
    { icon: Quote, label: 'Quote', active: editor.isActive('blockquote'), run: () => editor.chain().focus().toggleBlockquote().run() },
    { icon: List, label: 'Bullet list', active: editor.isActive('bulletList'), run: () => editor.chain().focus().toggleBulletList().run() },
    { icon: ListOrdered, label: 'Numbered list', active: editor.isActive('orderedList'), run: () => editor.chain().focus().toggleOrderedList().run() },
    { icon: Minus, label: 'Divider', active: false, run: () => editor.chain().focus().setHorizontalRule().run() },
  ];

  return (
    <div className="soleil-editor">
      {editable && (
        <div className="flex flex-wrap items-center gap-1 pb-3 mb-4 border-b border-[var(--border)] no-print">
          {tools.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.label}
                type="button"
                onClick={t.run}
                title={t.label}
                aria-label={t.label}
                className={cn(
                  'p-2 rounded-lg transition-colors cursor-pointer',
                  t.active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]',
                )}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
};
