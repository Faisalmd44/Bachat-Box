type PickupCodeProps = {
  code: string;
  size?: 'md' | 'lg';
};

/** The 4-digit pickup code, one box per digit, readable at arm's length at the counter. */
export default function PickupCode({ code, size = 'lg' }: PickupCodeProps) {
  const box = size === 'lg' ? 'h-16 w-14 text-4xl' : 'h-12 w-10 text-2xl';

  return (
    <div role="img" aria-label={`Pickup code ${code.split('').join(' ')}`} className="flex justify-center gap-2">
      {code.split('').map((digit, index) => (
        <span
          key={index}
          aria-hidden="true"
          className={`${box} flex items-center justify-center rounded-2xl border-2 border-emerald-200 bg-white font-mono font-extrabold text-navy shadow-sm`}
        >
          {digit}
        </span>
      ))}
    </div>
  );
}
