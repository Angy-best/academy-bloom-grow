import { Link } from '@tanstack/react-router';
import { Award,Clock,ArrowUpRight,BarChart3,Briefcase,ChartNoAxesCombined,Users,Target,Lightbulb } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Tables } from '@/integrations/supabase/types';
import { Rating } from './rating';
import { formatFee } from '@/lib/catalog-rules';
export type Program=Tables<'programs'>;
const icons:Record<string,typeof Award>={Finance:ChartNoAxesCombined,Management:Users,Technology:BarChart3,Marketing:Target,Business:Lightbulb,'Career development & Professional Growth':Users,'Business & Entrepreneurship':Lightbulb,'IT & Technological Skills':BarChart3,'Personal Development & Mindset':Target};
export function ProgramCard({program:p,onEnroll,enrolled=false}:{program:Program;onEnroll?:(p:Program)=>void;enrolled?:boolean}){const Icon=icons[p.category]??Briefcase;
return <article className="program-card group"><div className={`program-art ${p.catalog_section==='program'?'art-marketing':p.category==='Finance'?'art-technology':'art-management'}`}><Icon className="program-art-icon" strokeWidth={1.3}/><span className="art-label">SIGNAL CONNECT AFRICA<br/>ACADEMY</span></div><div className="p-6"><p className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase text-primary"><Award size={14}/>{p.certification_type}</p><h3 className="text-xl font-bold leading-snug">{p.title}</h3><Rating rating={p.rating} fill={p.star_fill} count={p.participant_label}/>{p.description&&<p className="mt-3 text-sm leading-relaxed text-muted-foreground">{p.description}</p>}<div className="mt-5 flex items-start gap-2 border-t pt-4 text-xs leading-relaxed text-muted-foreground"><Clock size={14} className="mt-0.5 shrink-0"/><span>{p.duration}</span></div>{p.catalog_section==='program'&&<p className="mt-3 text-xs leading-relaxed text-muted-foreground">Category: {p.category}</p>}<strong className="mt-5 block text-lg text-primary">{formatFee(p.fee_ngn)}</strong><ProgramAction program={p} onEnroll={onEnroll} enrolled={enrolled}/></div></article>;
}
export function ProgramAction({program,onEnroll,enrolled=false}:{program:Program;onEnroll?:(p:Program)=>void;enrolled?:boolean}) {
 return onEnroll?<Button variant="outline" className="mt-5 w-full justify-between" onClick={()=>onEnroll(program)} disabled={enrolled}>{enrolled?'Enrolled':'Explore Certification'}<ArrowUpRight/></Button>:<Button asChild variant="outline" className="mt-5 w-full justify-between"><Link to="/auth" search={{mode:'login',program:program.id}}>Explore Certification<ArrowUpRight/></Link></Button>;
}