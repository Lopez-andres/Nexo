import type { ReactNode } from "react";

/** Iconos propios, dibujados a trazo. Siempre acompañan a un texto o a una etiqueta. */
function Icon({ children, size = 18 }: { readonly children: ReactNode; readonly size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

export const SparkleIcon = () => (
  <Icon size={24}>
    <path d="M10.5 4.5c.8 4.6 2.4 6.2 7 7-4.6.8-6.2 2.4-7 7-.8-4.6-2.4-6.2-7-7 4.6-.8 6.2-2.4 7-7z" fill="currentColor" />
    <path d="M18.6 3.2c.3 1.6.9 2.2 2.4 2.4-1.5.3-2.1.9-2.4 2.4-.3-1.5-.9-2.1-2.4-2.4 1.5-.2 2.1-.8 2.4-2.4z" fill="currentColor" strokeWidth="1" />
  </Icon>
);
export const CopyIcon = () => <Icon><rect x="9" y="3.5" width="11" height="13" rx="2.2" /><path d="M15 20.5H6.2A2.2 2.2 0 0 1 4 18.300V8" /></Icon>;
export const DownloadIcon = () => <Icon><path d="M12 4v11m0 0 4.500-4.500M12 15l-4.500-4.500M4.500 19.500h15" /></Icon>;
export const ExpandIcon = () => <Icon><path d="M14.500 4H20v5.500M20 4l-6 6M9.500 20H4v-5.500M4 20l6-6" /></Icon>;
export const CloseIcon = () => <Icon><path d="M6 6l12 12M18 6 6 18" /></Icon>;
export const SlidersIcon = () => <Icon size={20}><path d="M3 6h8M15 6h6M3 12h3M10 12h11M3 18h10M17 18h4" /><path d="M13 4v4M8 10v4M15 16v4" /></Icon>;
export const RefreshIcon = () => <Icon><path d="M20 11a8 8 0 1 0-2.300 6.300" /><path d="M20 5v6h-6" /></Icon>;
export const UndoIcon = () => <Icon><path d="M8.500 5 4 9.500 8.500 14" /><path d="M4 9.500h10a5.500 5.500 0 0 1 0 11h-3" /></Icon>;
export const DocumentIcon = () => <Icon><path d="M6 3.500h8l4.500 4.500v12.500H6z" /><path d="M14 3.500V8h4.500M9 12.500h6M9 16h4" /></Icon>;
export const SoundIcon = ({ on }: { readonly on: boolean }) => (
  <Icon>
    <path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor" />
    {on ? <path d="M15.500 9.200a4 4 0 0 1 0 5.600M18.300 6.500a8 8 0 0 1 0 11" /> : <path d="m16 9.500 5 5M21 9.500l-5 5" />}
  </Icon>
);
