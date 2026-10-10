import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { adminOverview } from '@/lib/admin.functions';
import { learnerGroupCounts } from '@/lib/free-course-rules';

const filters = [['all', 'All users'], ['free', 'Free courses'], ['paid', 'Paid courses'], ['featured', 'Featured course']] as const;
const date = (v: string) => new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export function AdminDashboard() {
  const { data, isLoading, error } = useQuery({ queryKey: ['admin-overview'], queryFn: () => adminOverview() });
  const [filter, setFilter] = useState<(typeof filters)[number][0]>('all');
  const [showAll, setShowAll] = useState<'reg' | 'res' | null>(null);
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading dashboard…</p>;
  if (error || !data) return <p className="text-sm text-destructive">Dashboard couldn’t load.</p>;
  const stats = [['Total learners', data.totalLearners], ['Active learners', data.activeLearners], ['Total courses', data.totalCourses], ['Certifications issued', data.certificatesIssued], ['Exams completed', data.examsCompleted], ['Pass rate', `${data.passRate}%`]] as const;
  const users = filter === 'all' ? data.users : data.users.filter(u => u.kinds.includes(filter));
  const counts = learnerGroupCounts(data.users);
  const regItem = (u: (typeof data.recentRegistrations)[number]) => <li key={u.id} className="flex justify-between gap-4 p-4 text-sm"><span><strong>{u.first_name} {u.last_name}</strong><br /><span className="text-muted-foreground">{u.email}</span></span><span className="text-muted-foreground">{date(u.created_at)}</span></li>;
  const resItem = (r: (typeof data.recentResults)[number]) => <li key={r.id} className="flex justify-between gap-4 p-4 text-sm"><span><strong>{r.learner}</strong><br /><span className="text-muted-foreground">{r.quiz} · {r.course}</span></span><span className={r.passed ? 'font-semibold text-primary' : 'text-destructive'}>{r.score}% {r.passed ? 'Passed' : 'Failed'}</span></li>;
  return <div className="space-y-12">
    <header><p className="eyebrow">OVERVIEW</p><h1 className="mt-3 text-3xl font-bold">Dashboard</h1></header>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{stats.map(([label, value]) => <div key={label} className="border bg-card p-6"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-bold">{value}</p></div>)}</section>
    <section className="grid gap-8 xl:grid-cols-2">
      <div><div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Recent registrations</h2>{data.recentRegistrations.length > 10 && <Button size="sm" variant="outline" onClick={() => setShowAll('reg')}>Show all ({data.recentRegistrations.length})</Button>}</div>{data.recentRegistrations.length ? <ul className="divide-y border">{data.recentRegistrations.slice(0, 10).map(regItem)}</ul> : <p className="text-sm text-muted-foreground">No registrations yet.</p>}</div>
      <div><div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Recent exam results</h2>{data.recentResults.length > 10 && <Button size="sm" variant="outline" onClick={() => setShowAll('res')}>Show all ({data.recentResults.length})</Button>}</div>{data.recentResults.length ? <ul className="divide-y border">{data.recentResults.slice(0, 10).map(resItem)}</ul> : <p className="text-sm text-muted-foreground">No exam results yet.</p>}</div>
    </section>
    <section><h2 className="mb-4 text-lg font-semibold">Learners ({counts.all})</h2><div className="mb-4 flex flex-wrap gap-2">{filters.map(([id, label]) => <Button key={id} size="sm" variant={filter === id ? 'default' : 'outline'} onClick={() => setFilter(id)}>{label} ({counts[id]})</Button>)}</div>
      <div className="overflow-x-auto border"><table className="w-full text-left text-sm"><thead className="bg-muted"><tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Phone</th><th className="p-3">Courses taken</th><th className="p-3">Joined</th></tr></thead><tbody>{users.map(u => <tr key={u.id} className="border-t"><td className="p-3">{u.first_name} {u.last_name}</td><td className="p-3">{u.email}</td><td className="p-3">{u.phone ?? '—'}</td><td className="p-3 capitalize">{u.kinds.join(', ') || 'None yet'}</td><td className="p-3">{date(u.created_at)}</td></tr>)}{!users.length && <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No learners in this group.</td></tr>}</tbody></table></div>
    </section>
    <Dialog open={!!showAll} onOpenChange={o => { if (!o) setShowAll(null); }}><DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl"><DialogTitle>{showAll === 'reg' ? 'All registrations' : 'All exam results'}</DialogTitle><DialogDescription>Newest first</DialogDescription><ul className="divide-y border">{showAll === 'reg' ? data.recentRegistrations.map(regItem) : data.recentResults.map(resItem)}</ul></DialogContent></Dialog>
  </div>;
}
