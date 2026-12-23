"use client";

import { useEffect, useId } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { fieldError } from "./error-utils";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading2, Heading3, Italic, Link2, List, ListOrdered, Minus, Quote, Redo2, Underline, Undo2, Unlink } from "lucide-react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

function ToolbarButton({ onClick, active, label, children, disabled }: { onClick: () => void; active?: boolean; label: string; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cn("grid size-9 place-items-center rounded-xs text-sand-600 hover:bg-sand-100 hover:text-sand-900 disabled:opacity-40", active && "bg-brand-50 text-brand-800")}
    >
      {children}
    </button>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const setLink = () => {
    const previous = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Link URL (https://… or /page)", previous ?? "https://");
    if (url === null) return;
    if (url === "" ) return void editor.chain().focus().unsetLink().run();
    if (!/^(https?:\/\/|\/|mailto:|tel:)/i.test(url)) return void window.alert("Only http(s), mailto:, tel: or site-relative links are allowed.");
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  };
  return (
    <div role="toolbar" aria-label="Formatting" className="flex flex-wrap gap-0.5 border-b border-sand-200 bg-sand-25 p-1">
      <ToolbarButton label="Bold" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}><Bold className="size-4" /></ToolbarButton>
      <ToolbarButton label="Italic" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic className="size-4" /></ToolbarButton>
      <ToolbarButton label="Underline" active={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()}><Underline className="size-4" /></ToolbarButton>
      <span className="mx-1 w-px self-stretch bg-sand-200" aria-hidden />
      <ToolbarButton label="Heading" active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 className="size-4" /></ToolbarButton>
      <ToolbarButton label="Subheading" active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}><Heading3 className="size-4" /></ToolbarButton>
      <ToolbarButton label="Bulleted list" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}><List className="size-4" /></ToolbarButton>
      <ToolbarButton label="Numbered list" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered className="size-4" /></ToolbarButton>
      <ToolbarButton label="Quote" active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()}><Quote className="size-4" /></ToolbarButton>
      <ToolbarButton label="Divider" onClick={() => editor.chain().focus().setHorizontalRule().run()}><Minus className="size-4" /></ToolbarButton>
      <span className="mx-1 w-px self-stretch bg-sand-200" aria-hidden />
      <ToolbarButton label="Add link" active={editor.isActive("link")} onClick={setLink}><Link2 className="size-4" /></ToolbarButton>
      <ToolbarButton label="Remove link" disabled={!editor.isActive("link")} onClick={() => editor.chain().focus().unsetLink().run()}><Unlink className="size-4" /></ToolbarButton>
      <span className="ms-auto flex gap-0.5">
        <ToolbarButton label="Undo" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()}><Undo2 className="size-4" /></ToolbarButton>
        <ToolbarButton label="Redo" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()}><Redo2 className="size-4" /></ToolbarButton>
      </span>
    </div>
  );
}

function EditorInner({ id, value, onChange, onBlur, lang, invalid, describedBy }: { id: string; value: string; onChange: (html: string) => void; onBlur: () => void; lang?: string; invalid?: boolean; describedBy?: string }) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false, autolink: true, protocols: ["http", "https", "mailto", "tel"] } })],
    content: value || "",
    editorProps: {
      attributes: {
        id,
        lang: lang ?? "",
        role: "textbox",
        "aria-multiline": "true",
        "aria-invalid": invalid ? "true" : "false",
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
        class: "prose-content max-w-none",
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? "" : e.getHTML()),
    onBlur: () => onBlur(),
  });
  // Sync external resets (form.reset) into the editor.
  useEffect(() => {
    if (editor && !editor.isFocused && value !== (editor.isEmpty ? "" : editor.getHTML())) {
      editor.commands.setContent(value || "", { emitUpdate: false });
    }
  }, [editor, value]);
  return (
    <div className={cn("editor-surface overflow-hidden rounded-sm border bg-white focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-600/20", invalid ? "border-danger-600" : "border-sand-300")}>
      {editor ? <Toolbar editor={editor} /> : <div className="h-11 border-b border-sand-200 bg-sand-25" />}
      <EditorContent editor={editor} />
    </div>
  );
}

export function RichTextField({ name, label, hint, lang, className, required }: { name: string; label: React.ReactNode; hint?: string; lang?: string; className?: string; required?: boolean }) {
  const id = useId();
  const { control, formState } = useFormContext();
  const error = fieldError(formState.errors, name);
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={id} onClick={() => document.getElementById(id)?.focus()}>
        {label}
        {required ? <span className="ms-0.5 text-danger-600" aria-hidden>*</span> : null}
      </Label>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <EditorInner id={id} value={(field.value as string) ?? ""} onChange={field.onChange} onBlur={field.onBlur} lang={lang} invalid={Boolean(error)} describedBy={error ? `${id}-error` : hint ? `${id}-hint` : undefined} />
        )}
      />
      {hint && !error ? <p id={`${id}-hint`} className="text-xs text-sand-600">{hint}</p> : null}
      {error ? <p id={`${id}-error`} role="alert" className="text-xs font-medium text-danger-700">{error}</p> : null}
    </div>
  );
}

/** Bangla + English rich text editors shown as tabs on small screens and side by side on wide ones. */
export function BilingualRichText({ name, label, hint }: { name: string; label: string; hint?: string }) {
  return (
    <fieldset className="grid gap-4 xl:grid-cols-2">
      <legend className="sr-only">{label}</legend>
      <RichTextField name={`${name}Bn`} lang="bn" label={<>{label} <span className="font-normal text-sand-500">· বাংলা</span></>} hint={hint} />
      <RichTextField name={`${name}En`} lang="en" label={<>{label} <span className="font-normal text-sand-500">· English</span></>} />
    </fieldset>
  );
}
