import BachatBoxLogo from './components/BachatBoxLogo';

// Step 1 placeholder. Real screens and routing come in later steps.
export default function App() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-slate-950 px-6 text-center">
      <BachatBoxLogo size="lg" showTagline />
      <p className="text-sm text-slate-400">Flash surplus deals near you. Coming soon.</p>
    </main>
  );
}
