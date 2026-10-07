import { Star } from 'lucide-react';
import { starPortions } from '@/lib/catalog-rules';
export function Rating({rating,fill,count}:{rating:number;fill:number;count:string}) {
 return <div className="course-rating" aria-label={`${rating} out of 5, ${count} participants`}><strong>{rating}/5</strong><span className="rating-stars" aria-hidden="true">{starPortions(fill).map((portion,i)=><span className="rating-star" key={i}><Star/><span className="rating-star-fill" style={{clipPath:`inset(0 ${(1-portion)*100}% 0 0)`}}><Star/></span></span>)}</span><span className="text-muted-foreground">({count})</span></div>;
}