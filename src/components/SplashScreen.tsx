import { Loader2 } from 'lucide-react';
import BachatBoxLogo from './BachatBoxLogo';

export default function SplashScreen() {
  return (
    <div
      role="status"
      aria-label="Loading BachatBox"
      className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-slate-950 px-6"
    >
      <BachatBoxLogo size="lg" showTagline />
      <Loader2 className="h-6 w-6 animate-spin text-orange-500" aria-hidden="true" />
    </div>
  );
}
