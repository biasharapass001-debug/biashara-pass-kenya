import {redirect} from "next/navigation";
import {currentUser} from "@/lib/session";
import ChangeInitialPassword from "@/components/ChangeInitialPassword";
export const dynamic="force-dynamic";
export default async function ChangeBusinessPasswordPage(){
 const user=await currentUser();
 if(!user)redirect("/auth/sign-in?next=%2Fbusiness%2Fdashboard");
 if(!user.must_change_password)redirect("/business/dashboard");
 return <main className="auth-page"><ChangeInitialPassword email={user.email||""}/></main>;
}
