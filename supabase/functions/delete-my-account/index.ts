import { createClient } from 'npm:@supabase/supabase-js@2.89.0';
const cors = {'Access-Control-Allow-Origin':'https://israamin.github.io','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const reply=(code:string,status=200)=>Response.json({code},{status,headers:cors});
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:cors});
  if(req.method!=='POST')return reply('METHOD',405);
  try {
    const token=req.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1];
    if(!token)return reply('UNAUTHORIZED',401);
    const url=Deno.env.get('SUPABASE_URL')!;
    const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
    const admin=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,options);
    const {data:{user},error:authError}=await admin.auth.getUser(token);
    if(authError||!user?.email)return reply('UNAUTHORIZED',401);
    const input=await req.json().catch(()=>null);
    if(typeof input?.name!=='string'||input.name.length>120||typeof input?.password!=='string'||!input.password||input.password.length>1024||input.confirmed!==true)return reply('INVALID',400);
    const readProfile=()=>admin.from('profiles').select('display_name,role').eq('id',user.id).single();
    const {data:p,error:pe}=await readProfile();
    if(pe||!p)return reply('UNAVAILABLE',503);
    if(p.role!=='student')return reply('PROTECTED',403);
    if(input.name.trim()!==p.display_name)return reply('NAME_MISMATCH',400);
    const verifier=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,options);
    const {data:verified,error:verifyError}=await verifier.auth.signInWithPassword({email:user.email,password:input.password});
    if(verifyError||verified.user?.id!==user.id||!verified.session)return reply('PASSWORD',403);
    // Dispose of the temporary password-verification session.
    const {error:logoutError}=await verifier.auth.signOut({scope:'local'});
    if(logoutError)return reply('UNAVAILABLE',503);
    const {data:latest,error:latestError}=await readProfile();
    if(latestError||!latest)return reply('UNAVAILABLE',503);
    if(latest.role!=='student')return reply('PROTECTED',403);
    if(latest.display_name!==input.name.trim())return reply('NAME_MISMATCH',400);
    // Only remove private avatar objects in the authenticated user's own folder.
    const bucket=admin.storage.from('profile-avatars');
    for(let batch=0;batch<20;batch++){
      const {data:files,error}=await bucket.list(user.id,{limit:100});
      if(error)return reply('UNAVAILABLE',503);
      if(!files?.length)break;
      if(files.some(f=>!f.id||f.name.includes('/')))return reply('UNAVAILABLE',503);
      const {error:removeError}=await bucket.remove(files.map(f=>user.id+'/'+f.name));
      if(removeError)return reply('UNAVAILABLE',503);
      if(batch===19)return reply('UNAVAILABLE',503);
    }
    const {data:finalProfile,error:finalError}=await readProfile();
    if(finalError||!finalProfile)return reply('UNAVAILABLE',503);
    if(finalProfile.role!=='student')return reply('PROTECTED',403);
    if(finalProfile.display_name!==input.name.trim())return reply('NAME_MISMATCH',400);
    const {error:deleteError}=await admin.auth.admin.deleteUser(user.id,false);
    if(deleteError){console.error('Account deletion failed:',deleteError.code);return reply('DELETE_FAILED',409);}
    return reply('DELETED');
  } catch {return reply('UNAVAILABLE',503);}
});