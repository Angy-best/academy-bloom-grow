import { queryOptions } from '@tanstack/react-query';
import { listPrograms, getAcademyAccount } from './academy.functions';
export const programsQuery = queryOptions({queryKey:['programs'],queryFn:()=>listPrograms()});
export const accountQuery = queryOptions({queryKey:['academy-account'],queryFn:()=>getAcademyAccount()});
export function academyHead(title:string,description:string){return {meta:[{title:`${title} | Signal Connect Africa Academy`},{name:'description',content:description},{property:'og:title',content:`${title} | Signal Connect Africa Academy`},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]};}