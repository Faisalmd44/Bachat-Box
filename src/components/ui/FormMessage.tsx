type FormMessageProps = {
  tone: 'error' | 'success' | 'info';
  children: string;
};

const TONE_CLASSES: Record<FormMessageProps['tone'], string> = {
  error: 'bg-red-500/10 text-red-400 ring-red-500/30',
  success: 'bg-emerald-500/10 text-emerald-400 ring-emerald-500/30',
  info: 'bg-amber-400/10 text-amber-400 ring-amber-400/30',
};

export default function FormMessage({ tone, children }: FormMessageProps) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-lg px-3 py-2 text-sm ring-1 ${TONE_CLASSES[tone]}`}
    >
      {children}
    </p>
  );
}
