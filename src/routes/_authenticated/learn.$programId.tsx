import { createFileRoute, Link } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { ArrowLeft, FileText, PlayCircle, Lock, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getCourseLessons } from '@/lib/learn.functions';
import { academyHead } from '@/lib/academy-queries';

const courseQuery = (programId: string) => queryOptions({ queryKey: ['course-lessons', programId], queryFn: () => getCourseLessons({ data: { programId } }) });

export const Route = createFileRoute('/_authenticated/learn/$programId')({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(courseQuery(params.programId)),
  head: () => academyHead('Course', 'Study your Signal Connect Africa Academy course modules and lessons.'),
  errorComponent: ({ reset }) => <div className="site-width py-20"><h1 className="text-2xl font-bold">This course couldn’t load</h1><Button className="mt-4" onClick={reset}>Try again</Button></div>,
  notFoundComponent: () => <p className="site-width py-20">Course not found.</p>,
  component: Learn,
});

function Learn() {
  const { programId } = Route.useParams();
  const { data } = useSuspenseQuery(courseQuery(programId));
  const back = <Button asChild variant="ghost"><Link to="/dashboard" search={{ view: 'my' }}><ArrowLeft />My Academy</Link></Button>;
  if (!data) return <main className="site-width py-16">{back}<p className="mt-6">This course isn’t available.</p></main>;
  return <main className="site-width py-12">
    {back}
    <p className="eyebrow mt-8">{data.program.certification_type}</p>
    <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{data.program.title}</h1>
    <p className="mt-4 max-w-2xl text-muted-foreground">{data.program.description}</p>
    {data.locked ? <div className="mt-10 border bg-card p-8 text-center"><Lock className="mx-auto text-primary" /><p className="mt-4 font-semibold">Complete payment to unlock this course.</p></div>
      : data.modules.length === 0 ? <p className="mt-10 border bg-card p-8 text-center text-muted-foreground">Lessons for this course will appear here soon.</p>
      : <div className="mt-10 space-y-8">{data.modules.map((m, i) => <section key={m.id} className="border bg-card p-6">
        <h2 className="text-xl font-bold">Module {i + 1}: {m.title}</h2>
        <ol className="mt-5 space-y-6">{m.lessons.map((l, j) => <li key={l.id} className="border-t pt-5">
          <h3 className="flex items-center gap-2 font-semibold">{l.content_type === 'video' ? <PlayCircle size={18} className="text-primary" /> : <FileText size={18} className="text-primary" />}{j + 1}. {l.title}</h3>
          {l.body && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{l.body}</p>}
          {l.url && l.content_type === 'video' && <video controls preload="metadata" src={l.url} className="mt-4 w-full max-w-3xl bg-muted" />}
          {l.url && l.content_type === 'pdf' && <iframe title={l.title} src={l.url} className="mt-4 h-[70vh] w-full border" />}
          {l.url && <Button asChild variant="outline" size="sm" className="mt-4"><a href={l.url} target="_blank" rel="noopener noreferrer"><Download />{l.file_name ?? 'Open file'}</a></Button>}
        </li>)}</ol>
      </section>)}</div>}
  </main>;
}
