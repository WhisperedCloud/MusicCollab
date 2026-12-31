"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

// A dropdown that picks one choice from a list. The first choice is "any", with an empty value.
// Keys: Up and Down move, Home and End jump, Enter or Space picks, Escape closes.
export function Dropdown({ label, any, options, value, onChange }: { label: string; any: string; options: readonly string[]; value: string; onChange: (next: string) => void }) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const items = ["", ...options];
  const [at, setAt] = useState(0);

  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    list.current?.querySelector<HTMLElement>("[data-at='true']")?.scrollIntoView({ block: "nearest" });
    return () => document.removeEventListener("pointerdown", away);
  }, [open, at]);

  const show = () => { setAt(Math.max(0, items.indexOf(value))); setOpen(true); };
  const pick = (item: string) => { onChange(item); setOpen(false); };

  const onKey = (event: React.KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp"].includes(event.key)) { event.preventDefault(); show(); }
      return;
    }
    const move = (next: number) => { event.preventDefault(); setAt(Math.min(items.length - 1, Math.max(0, next))); };
    if (event.key === "ArrowDown") move(at + 1);
    else if (event.key === "ArrowUp") move(at - 1);
    else if (event.key === "Home") move(0);
    else if (event.key === "End") move(items.length - 1);
    else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); pick(items[at]); }
    else if (event.key === "Escape") { event.preventDefault(); setOpen(false); }
    else if (event.key === "Tab") setOpen(false);
  };

  return (
    <div ref={box} className="relative">
      <span id={`${id}-label`} className="label">{label}</span>
      <button type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`} aria-labelledby={`${id}-label ${id}-value`} aria-activedescendant={open ? `${id}-${at}` : undefined} onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey} className={`field flex items-center justify-between gap-3 text-left ${open ? "!border-ink" : ""}`}>
        <span id={`${id}-value`} className={`truncate ${value ? "" : "text-muted"}`}>{value || any}</span>
        <ChevronDown size={16} aria-hidden className={`shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul ref={list} id={`${id}-list`} role="listbox" aria-labelledby={`${id}-label`} className="absolute z-20 left-0 right-0 mt-1 max-h-72 overflow-y-auto bg-sheet border border-ink py-1">
          {items.map((item, i) => (
            <li key={item || "any"} id={`${id}-${i}`} role="option" aria-selected={item === value} data-at={i === at} onPointerEnter={() => setAt(i)} onClick={() => pick(item)} className={`flex items-center justify-between gap-3 min-h-10 px-3 cursor-pointer ${i === at ? "bg-paper" : ""} ${item === value ? "font-medium" : ""}`}>
              <span className="truncate">{item || any}</span>
              {item === value && <Check size={16} aria-hidden className="shrink-0" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
