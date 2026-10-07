import { Link,useNavigate,useRouter } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useState,createContext,useContext } from 'react';
import type { User } from '@supabase/supabase-js';
import { GraduationCap,ShieldCheck,ArrowUpRight,LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { VerificationModal } from './verification';
export const AcademyUserContext=createContext<User|null>(null);
export function AcademyHeader(){const user=useContext(AcademyUserContext);const [verify,setVerify]=useState(false);const navigate=useNavigate();const queryClient=useQueryClient();
 async function logout(){await queryClient.cancelQueries();queryClient.clear();await supabase.auth.signOut();await navigate({to:'/auth',replace:true,search:{mode:'login'}});}
 return <><header className="academy-header"><div className="site-width flex flex-wrap items-center justify-between gap-4"><Link to="/" className="brand"><span className="brand-mark"><GraduationCap size={26}/></span><span><strong>Signal Connect Africa</strong><small>ACADEMY</small></span></Link><nav className="flex items-center gap-2 sm:gap-4" aria-label="Main navigation"><Button variant="ghost" className="verify-nav" onClick={()=>setVerify(true)}><ShieldCheck/>Verify Certificate</Button><span className="hidden h-5 border-l sm:block"/>{user?<><Button asChild variant="ghost"><Link to="/dashboard" search={{view:'my'}}>My Academy</Link></Button><Button variant="ghost" size="icon" aria-label="Log out" onClick={logout}><LogOut/></Button></>:<Button asChild variant="ghost"><Link to="/auth" search={{mode:'login'}}>Log In</Link></Button>}{!user&&<Button asChild><Link to="/auth" search={{mode:'signup'}}>Sign Up <ArrowUpRight/></Link></Button>}</nav></div></header><VerificationModal open={verify} onOpenChange={setVerify}/></>;
}