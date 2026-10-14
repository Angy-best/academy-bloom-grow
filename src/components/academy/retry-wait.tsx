import { Dialog,DialogContent,DialogTitle,DialogDescription } from '@/components/ui/dialog';
import { displayDate,type AssessmentCategory } from '@/lib/assessment-rules';
export function RetryWaitDialog({open,onOpenChange,category,retryAt}:{open:boolean;onOpenChange:(o:boolean)=>void;category:AssessmentCategory;retryAt:string|null}){
 return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-w-md"><DialogTitle>Retry not available yet</DialogTitle><DialogDescription>You must wait {category==='free'?'2 weeks':category==='featured'?'1 week':'4 weeks'} after your result before trying again.</DialogDescription>{retryAt&&<p className="font-semibold">You can retry anytime from {displayDate(retryAt)}.</p>}{category!=='free'&&<p className="text-sm text-muted-foreground">A new certification payment is required for each retake.</p>}</DialogContent></Dialog>;
}
