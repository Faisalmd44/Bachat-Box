import { Mail, Phone, User } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function DetailRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <Icon className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <p className="truncate text-sm text-slate-100">{value}</p>
      </div>
    </div>
  );
}

/** Customer profile tab. Basic account details for now. */
export default function ProfilePage() {
  const { user, profile } = useAuth();

  return (
    <section className="px-4 pt-6">
      <h1 className="text-xl font-bold text-white">Profile</h1>
      <div className="mt-4 divide-y divide-slate-800 overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-slate-800">
        <DetailRow icon={User} label="Name" value={profile?.full_name ?? 'Not set'} />
        <DetailRow icon={Mail} label="Email" value={user?.email ?? 'Not set'} />
        <DetailRow icon={Phone} label="Phone" value={profile?.phone ?? 'Not set'} />
      </div>
      <p className="mt-4 text-center text-xs text-slate-500">Editing your profile is coming soon.</p>
    </section>
  );
}
