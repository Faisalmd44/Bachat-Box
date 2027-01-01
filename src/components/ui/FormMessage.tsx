type FormMessageProps = {
  tone: 'error' | 'success' | 'info';
  children: string;
};

const TONE_CLASSES: Record<FormMessageProps['tone'], string> = {
  error: 'bg-red-50 text-red-700 ring-red-200',
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  info: 'bg-amber-50 text-amber-800 ring-amber-200',
};

export default function FormMessage({ tone, children }: FormMessageProps) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-xl px-3 py-2 text-sm ring-1 ${TONE_CLASSES[tone]}`}
    >
      {children}
    </p>
  );
}
