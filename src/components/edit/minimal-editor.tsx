"use client";

import * as React from "react";
import { Bold, Italic, List, ListOrdered, Link as LinkIcon } from "lucide-react";
import { sanitizeRichText } from "@/lib/sanitize";
import { isValidHttpUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

interface MinimalEditorProps {
  value: string;
  onChange: (html: string) => void;
  label: string;
  placeholder?: string;
  className?: string;
}

/**
 * Minimaler Rich-Text-Editor (Bold, Kursiv, Aufzählung, Link).
 * Bewusst kein TipTap — weniger Dependencies, gleiche DAU-Sicherheit.
 * Ausgabe wird beim Rendern sanitized (div/b/i werden zu p/strong/em, siehe sanitize.ts).
 */
export function MinimalEditor({
  value,
  onChange,
  label,
  placeholder,
  className,
}: MinimalEditorProps) {
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (ref.current && ref.current.innerHTML !== value) {
      ref.current.innerHTML = sanitizeRichText(value);
    }
  }, [value]);

  const exec = (cmd: string, val?: string) => {
    document.execCommand(cmd, false, val);
    ref.current?.focus();
    onChange(ref.current?.innerHTML || "");
  };

  const addLink = () => {
    const url = window.prompt("Link-URL (https://…)");
    if (url && (isValidHttpUrl(url) || /^mailto:[^\s]+$/i.test(url))) exec("createLink", url);
  };

  const tools = [
    { icon: Bold, cmd: "bold", label: "Fett" },
    { icon: Italic, cmd: "italic", label: "Kursiv" },
    { icon: List, cmd: "insertUnorderedList", label: "Aufzählung" },
    { icon: ListOrdered, cmd: "insertOrderedList", label: "Nummerierung" },
  ];

  return (
    <div className={cn("rounded-xl border border-ink/15 focus-within:ring-2 focus-within:ring-accent/30", className)}>
      <div className="flex items-center gap-1 border-b border-ink/10 bg-ink/[0.02] px-2 py-1.5">
        {tools.map((t) => (
          <button
            key={t.cmd}
            type="button"
            title={t.label}
            aria-label={t.label}
            onClick={() => exec(t.cmd)}
            className="inline-flex size-10 items-center justify-center rounded-md text-ink/70 hover:bg-ink/10 hover:text-ink"
          >
            <t.icon className="size-4" />
          </button>
        ))}
        <button
          type="button"
          title="Link"
          aria-label="Link einfügen"
          onClick={addLink}
          className="inline-flex size-10 items-center justify-center rounded-md text-ink/70 hover:bg-ink/10 hover:text-ink"
        >
          <LinkIcon className="size-4" />
        </button>
      </div>
      <div
        ref={ref}
        contentEditable
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onPaste={(event) => {
          event.preventDefault();
          const html = event.clipboardData.getData("text/html");
          if (html) exec("insertHTML", sanitizeRichText(html));
          else exec("insertText", event.clipboardData.getData("text/plain"));
        }}
        onDrop={(event) => event.preventDefault()}
        onInput={() => onChange(ref.current?.innerHTML || "")}
        className="richtext min-h-[120px] px-4 py-3 text-base text-ink focus:outline-none empty:before:content-[attr(data-placeholder)] empty:before:text-muted"
      />
    </div>
  );
}
