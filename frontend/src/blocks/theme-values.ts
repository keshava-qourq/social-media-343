import type { SlotTheme } from "./types";

export const slotTheme: SlotTheme = {
  AuthForm: {
    error: "text-[12px] text-red-600",
    field: "flex flex-col gap-[6px]",
    form: "flex flex-col gap-[12px]",
    input:
      "h-[36px] w-full rounded-[8px] bg-[var(--brand-bg)] px-[10px] text-[13px] text-[var(--brand-fg)] placeholder:text-[var(--brand-fg-muted)] shadow-[rgba(28,24,18,0.13)_0px_0px_0px_1px_inset] outline-none transition-colors duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]",
    label: "text-[12px] text-[var(--brand-fg-muted)]",
    link: "text-[12px] text-[var(--brand-accent)] underline underline-offset-2 transition-colors duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none hover:text-[var(--brand-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]",
    notice: "text-[11px] text-[var(--brand-fg-muted)] mt-[8px]",
    root: "w-full max-w-[380px] mx-auto rounded-[8px] bg-[var(--brand-surface)] p-[22px] text-[var(--brand-fg)] font-[family-name:var(--brand-font-body)] shadow-[rgba(28,24,18,0.13)_0px_0px_0px_1px_inset]",
    sso: "flex flex-col gap-[8px] pt-[12px] border-t border-[var(--brand-border)] mt-[12px]",
    ssoButton:
      "h-[36px] w-full rounded-[8px] bg-[var(--brand-surface)] text-[13px] text-[var(--brand-fg)] shadow-[rgba(28,24,18,0.13)_0px_0px_0px_1px_inset] transition-colors duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]",
    submit:
      "h-[36px] w-full rounded-[8px] bg-[var(--brand-primary)] text-[13px] text-[var(--brand-bg)] font-[family-name:var(--brand-font-heading)] transition-colors duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none hover:bg-[var(--brand-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]",
    title:
      "text-[20px] font-[family-name:var(--brand-font-heading)] text-[var(--brand-fg)] mb-[12px]",
  },
  DataForm: {
    actions:
      "flex items-center justify-end gap-[8px] pt-[12px] border-t border-[var(--brand-border)]",
    checkbox:
      "h-[14px] w-[14px] rounded-[8px] bg-[var(--brand-bg)] accent-[var(--brand-primary)] shadow-[rgba(28,24,18,0.13)_0px_0px_0px_1px_inset] transition-colors duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]",
    error: "text-[12px] text-red-600",
    field: "flex flex-col gap-[6px]",
    input:
      "h-[36px] w-full rounded-[8px] bg-[var(--brand-bg)] px-[10px] text-[13px] text-[var(--brand-fg)] placeholder:text-[var(--brand-fg-muted)] shadow-[rgba(28,24,18,0.13)_0px_0px_0px_1px_inset] outline-none transition-colors duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]",
    label: "text-[12px] text-[var(--brand-fg-muted)] font-[family-name:var(--brand-font-heading)]",
    notice: "text-[11px] text-[var(--brand-fg-muted)]",
    root: "w-full max-w-[780px] rounded-[8px] bg-[var(--brand-surface)] p-[22px] text-[var(--brand-fg)] font-[family-name:var(--brand-font-body)] shadow-[rgba(28,24,18,0.13)_0px_0px_0px_1px_inset] flex flex-col gap-[12px]",
    select:
      "h-[36px] w-full rounded-[8px] bg-[var(--brand-bg)] px-[10px] text-[13px] text-[var(--brand-fg)] shadow-[rgba(28,24,18,0.13)_0px_0px_0px_1px_inset] outline-none transition-colors duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]",
    submit:
      "h-[36px] rounded-[8px] bg-[var(--brand-primary)] px-[14px] text-[13px] text-[var(--brand-bg)] font-[family-name:var(--brand-font-heading)] transition-colors duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none hover:bg-[var(--brand-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]",
    textarea:
      "min-h-[96px] w-full rounded-[8px] bg-[var(--brand-bg)] p-[10px] text-[13px] text-[var(--brand-fg)] placeholder:text-[var(--brand-fg-muted)] shadow-[rgba(28,24,18,0.13)_0px_0px_0px_1px_inset] outline-none transition-colors duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]",
  },
  DataList: {
    action:
      "h-[28px] rounded-[8px] bg-[var(--brand-surface)] px-[10px] text-[12px] text-[var(--brand-fg)] shadow-[rgba(28,24,18,0.13)_0px_0px_0px_1px_inset] transition-colors duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]",
    badge:
      "rounded-[50px] bg-[var(--brand-accent)] px-[8px] py-[6px] text-[10px] text-[var(--brand-bg)]",
    empty: "py-[22px] text-center text-[12px] text-[var(--brand-fg-muted)]",
    error: "py-[12px] text-[12px] text-red-600",
    image: "h-[40px] w-[40px] rounded-[50px] object-cover bg-[var(--brand-hover)]",
    item: "flex items-center gap-[12px] rounded-[8px] bg-[var(--brand-bg)] p-[12px] shadow-[rgba(28,24,18,0.13)_0px_0px_0px_1px_inset] transition-colors duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]",
    itemMeta: "text-[11px] text-[var(--brand-fg-muted)] ml-auto",
    itemSubtitle: "text-[12px] text-[var(--brand-fg-muted)]",
    itemTitle: "text-[14px] font-[family-name:var(--brand-font-heading)] text-[var(--brand-fg)]",
    list: "flex flex-col gap-[8px]",
    root: "w-full max-w-[780px] rounded-[8px] bg-[var(--brand-surface)] p-[12px] text-[var(--brand-fg)] font-[family-name:var(--brand-font-body)] shadow-[rgba(28,24,18,0.13)_0px_0px_0px_1px_inset]",
    search:
      "h-[32px] w-full rounded-[8px] bg-[var(--brand-bg)] px-[10px] text-[13px] text-[var(--brand-fg)] placeholder:text-[var(--brand-fg-muted)] shadow-[rgba(28,24,18,0.13)_0px_0px_0px_1px_inset] outline-none mb-[12px] transition-colors duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]",
    skeleton:
      "h-[40px] rounded-[8px] bg-[var(--brand-hover)] animate-pulse motion-reduce:animate-none",
  },
  DataTable: {
    cell: "px-[10px] py-[10px] align-middle text-[13px] text-[var(--brand-fg)]",
    empty: "px-[10px] py-[22px] text-center text-[12px] text-[var(--brand-fg-muted)]",
    error: "px-[10px] py-[12px] text-[12px] text-red-600",
    filter:
      "h-[32px] rounded-[8px] bg-[var(--brand-bg)] px-[10px] text-[12px] text-[var(--brand-fg)] shadow-[rgba(28,24,18,0.13)_0px_0px_0px_1px_inset] outline-none transition-colors duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]",
    head: "text-[11px] uppercase tracking-wide text-[var(--brand-fg-muted)]",
    headCell: "px-[10px] py-[8px] text-left font-[family-name:var(--brand-font-heading)]",
    pageButton:
      "h-[28px] min-w-[28px] rounded-[8px] bg-[var(--brand-surface)] px-[10px] text-[12px] text-[var(--brand-fg)] shadow-[rgba(28,24,18,0.13)_0px_0px_0px_1px_inset] transition-colors duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]",
    pagination: "flex items-center justify-end gap-[8px] pt-[12px]",
    root: "w-full max-w-[780px] rounded-[8px] bg-[var(--brand-surface)] text-[13px] text-[var(--brand-fg)] font-[family-name:var(--brand-font-body)] shadow-[rgba(28,24,18,0.13)_0px_0px_0px_1px_inset] p-[12px]",
    row: "border-t border-[var(--brand-border)] transition-colors duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]",
    search:
      "h-[32px] flex-1 rounded-[8px] bg-[var(--brand-bg)] px-[10px] text-[13px] text-[var(--brand-fg)] placeholder:text-[var(--brand-fg-muted)] shadow-[rgba(28,24,18,0.13)_0px_0px_0px_1px_inset] outline-none transition-colors duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]",
    skeleton:
      "h-[14px] my-[8px] rounded-[8px] bg-[var(--brand-hover)] animate-pulse motion-reduce:animate-none",
    table: "w-full border-collapse text-[13px]",
    toolbar: "flex items-center gap-[8px] mb-[12px]",
  },
};
