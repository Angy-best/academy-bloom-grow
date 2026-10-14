import { Clock, ListChecks } from 'lucide-react';
import { examDetails, formatExamTime, type ExamOffering } from '@/lib/catalog-rules';

export function ExamSummary({program}:{program:ExamOffering}) {
  if(program.fee_ngn===0&&program.catalog_section!=='featured')return null;
  const details=examDetails(program);
  return <p className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-normal text-muted-foreground"><span className="inline-flex items-center gap-1.5"><ListChecks size={14} aria-hidden/>{details.questions} questions</span><span className="inline-flex items-center gap-1.5"><Clock size={14} aria-hidden/>{formatExamTime(details.minutes)}</span></p>;
}