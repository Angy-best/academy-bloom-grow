import { createFileRoute } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { adminStatus, adminLogin, adminLogout } from '@/lib/admin.functions';
import { AdminDashboard } from '@/components/admin/dashboard';
import { CourseManager } from '@/components/admin/courses';
import { RevenuePanel } from '@/components/admin/revenue';
import { QuizManager } from '@/components/admin/quizzes';

export const Route = createFileRoute('/admin')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Console | Signal Connect Africa Academy' }, { name: 'robots', content: 'noindex, nofollow' }, { name: 'description', content: 'Restricted area.' }, { property: 'og:title', content: 'Signal Connect Africa Academy' }, { property: 'og:description', content: 'Restricted area.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: AdminPage,
});

function AdminPage() {
  const status = useQuery({ queryKey: ['admin-status'], queryFn: () => adminStatus() });
  if (status.isLoading) return <main className="site-width py-24 text-sm text-muted-foreground">Loading…</main>;
  return status.data?.signedIn ? <Console /> : <Login />;
}

function Login() {
  const qc = useQueryClient();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError('');
    const f = new FormData(e.currentTarget);
    try {
      const r = await adminLogin({ data: { username: String(f.get('username') ?? ''), password: String(f.get('password') ?? '') } });
      if (!r.ok) { setError('locked' in r && r.locked ? 'Too many failed attempts. Please try again in 15 minutes.' : 'Incorrect username or password.'); return; }
      const st = await adminStatus();
      if (st.signedIn) qc.setQueryData(['admin-status'], st); else setError('Your browser blocked the sign-in. Open the site in its own tab and try again.');
    } catch { setError('Unable to sign in right now.'); } finally { setBusy(false); }
  }
  return <main className="site-width flex justify-center py-24"><form onSubmit={submit} className="w-full max-w-sm space-y-5 border bg-card p-8"><Lock className="text-primary" /><h1 className="text-2xl font-bold">Sign in</h1><label className="block text-sm"><span className="mb-2 block font-medium">Username</span><Input name="username" autoComplete="username" required /></label><label className="block text-sm"><span className="mb-2 block font-medium">Password</span><PasswordInput name="password" autoComplete="current-password" required /></label>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<Button className="w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button></form></main>;
}

const tabs = [['dashboard', 'Dashboard'], ['revenue', 'Revenue'], ['courses', 'Course Management'], ['quizzes', 'Quiz & Examination Management']] as const;
function Console() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<(typeof tabs)[number][0]>('dashboard');
  async function logout() { await adminLogout(); qc.removeQueries({ predicate: q => String(q.queryKey[0]).startsWith('admin') }); await qc.invalidateQueries({ queryKey: ['admin-status'] }); }
  return <main className="dashboard-layout"><aside className="dashboard-sidebar"><p className="mb-8 px-3 text-xs font-semibold uppercase text-muted-foreground">ADMIN</p><nav className="flex flex-col gap-2">{tabs.map(([id, label]) => <Button key={id} variant="ghost" className={`justify-start whitespace-normal text-left ${tab === id ? 'sidebar-active' : ''}`} onClick={() => setTab(id)}>{label}</Button>)}</nav><div className="mt-auto border-t pt-6"><Button variant="secondary" onClick={logout}>Sign out</Button></div></aside><div className="min-w-0 px-6 py-10 lg:px-12">{tab === 'dashboard' && <AdminDashboard />}{tab === 'revenue' && <RevenuePanel />}{tab === 'courses' && <CourseManager />}{tab === 'quizzes' && <QuizManager />}</div></main>;
}
