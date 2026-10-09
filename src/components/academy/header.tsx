import { Link } from '@tanstack/react-router';
import { useState,createContext,useContext } from 'react';
import type { User } from '@supabase/supabase-js';
import { ShieldCheck,ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { VerificationModal } from './verification';
import logo from '@/assets/signal-logo.png.asset.json';
export const AcademyUserContext=createContext<User|null|undefined>(undefined);
export function AcademyHeader(){const user=useContext(AcademyUserContext);const [verify,setVerify]=useState(false);
 return <><header className="academy-header"><div className="site-width grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4"><Link to="/" className="brand min-w-0"><img src={logo.url} alt="Signal Connect Africa logo" className="size-12 shrink-0 object-contain"/><span className="min-w-0"><strong>Signal Connect Africa</strong><small>ACADEMY</small></span></Link><nav className="flex shrink-0 items-center gap-2 sm:gap-4" aria-label="Main navigation"><Button variant="ghost" className="verify-nav" onClick={()=>setVerify(true)}><ShieldCheck/>Verify Certificate</Button><span className="hidden h-5 border-l sm:block"/>{user===null&&<Button asChild variant="ghost"><Link to="/auth" search={{mode:'login'}}>Log In</Link></Button>}{user===null&&<Button asChild><Link to="/auth" search={{mode:'signup'}}>Sign Up <ArrowUpRight/></Link></Button>}{user&&<Button asChild variant="ghost"><Link to="/dashboard" search={{}}>My Academy</Link></Button>}</nav></div></header><VerificationModal open={verify} onOpenChange={setVerify}/></>;
}
