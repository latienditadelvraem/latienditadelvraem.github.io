/* Adaptador: reemplaza el entorno de Claude por Supabase (base de datos, fotos, acceso del dueño). */
(()=>{if(!window.supabase){console.warn('Supabase no cargó');return}
const SB_URL='https://kzdyihakzohgzeyzxbff.supabase.co',SB_KEY='sb_publishable_fSIvhB_BIGUNAxTQgq_o8w_csTFCqCV';
const sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'implicit'}});
window.sb=sb;
const ready=(async()=>{let{data:{session}}=await sb.auth.getSession();if(!session){const r=await sb.auth.signInAnonymously();if(r.error)console.warn(r.error);session=r.data?.session}return session})();
const snap=rows=>({docs:rows.map(r=>({id:r.id,ref:{id:r.id},data:()=>r.data})),metadata:{}});
let chN=0;
function watch(filter,load,cb,err){let alive=true,t=null;const run=async()=>{try{const v=await load();if(alive)cb(v)}catch(e){err&&err(e)}};
 ready.then(()=>{run();const ch=sb.channel('c'+(++chN)).on('postgres_changes',{event:'*',schema:'public',table:'docs',filter},()=>{clearTimeout(t);t=setTimeout(run,250)}).subscribe();watch._c=(watch._c||[]).concat(ch)});
 const iv=setInterval(run,60000);return()=>{alive=false;clearInterval(iv)}}
const db={
 collection(col){return{onSnapshot(cb,err){return watch('col=eq.'+col,async()=>{const{data,error}=await sb.from('docs').select('id,data').eq('col',col);if(error)throw error;return snap(data)},cb,err)}}},
 doc(path){const[col,...r]=path.split('/'),id=r.join('/');
  const get=async()=>{await ready;const{data,error}=await sb.from('docs').select('data').eq('col',col).eq('id',id).maybeSingle();if(error)throw error;return{exists:!!data,id,data:()=>data?data.data:undefined}};
  return{get,
   async set(obj){await ready;const{error}=await sb.from('docs').upsert({col,id,data:JSON.parse(JSON.stringify(obj??{})),updated_at:new Date().toISOString()});if(error)throw error},
   async delete(){await ready;const{error}=await sb.from('docs').delete().eq('col',col).eq('id',id);if(error)throw error},
   onSnapshot(cb,err){return watch('id=eq.'+id,get,cb,err)}}}};
const user={async id(){const s=await ready;return s?.user?.id},async isOwner(){await ready;const{data}=await sb.rpc('is_admin');return data===true}};
const assets={async upload(file){const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'');const p=`${Date.now()}-${Math.random().toString(36).slice(2,8)}.${ext}`;const{error}=await sb.storage.from('assets').upload(p,file,{contentType:file.type||'application/octet-stream',upsert:false});if(error)throw error;return{id:sb.storage.from('assets').getPublicUrl(p).data.publicUrl}}};
const downloads={async save({filename,data}){const b=data instanceof Blob?data:new Blob([data],{type:'text/plain;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}};
const M={db,user,assets,downloads};
self.claude={use:async n=>{await ready.catch(()=>{});return M[n]||null}};
/* Carga inicial de datos (solo si la base está vacía y entra el dueño) */
window.sbSeed=async()=>{const{count}=await sb.from('docs').select('id',{count:'exact',head:true}).eq('col','products');if(count>0)return;const rows=await fetch('seed.json').then(r=>r.json());for(let i=0;i<rows.length;i+=50){const{error}=await sb.from('docs').upsert(rows.slice(i,i+50));if(error){console.warn(error);return}}};
/* Acceso del dueño */
window.ownerLogin=async()=>{const email=prompt('Correo del dueño de la tienda:');if(!email)return;const{error}=await sb.auth.signInWithOtp({email:email.trim().toLowerCase(),options:{emailRedirectTo:location.origin+location.pathname,shouldCreateUser:true}});alert(error?'No se pudo enviar: '+error.message:'Te enviamos un enlace de acceso a '+email+'. Ábrelo en este mismo navegador.')};
window.ownerLogout=async()=>{await sb.auth.signOut();location.reload()};
})();
