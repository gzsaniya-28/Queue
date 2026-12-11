const base=import.meta.env.VITE_API_URL||'http://localhost:4000/api';
export const getSession=()=>{try{return JSON.parse(sessionStorage.getItem('queueless-session')||'null')}catch{return null}};
export const setSession=value=>value?sessionStorage.setItem('queueless-session',JSON.stringify(value)):sessionStorage.removeItem('queueless-session');
export const subscribeTable=()=>()=>{};
export async function api(path,options={}){const session=getSession();const response=await fetch(`${base}${path}`,{...options,headers:{'Content-Type':'application/json',...(session?.token?{Authorization:`Bearer ${session.token}`}:{ }),...options.headers},body:options.body?JSON.stringify(options.body):undefined});const body=await response.json().catch(()=>({}));if(!response.ok)throw new Error(body.error||'Something went wrong. Please try again.');return body.data;}
export async function login(email,password){const data=await api('/auth/login',{method:'POST',body:{email,password}});setSession({token:data.token,user:{id:data.user.id,email:data.user.email}});return data;}
export async function register(body){const data=await api('/auth/register',{method:'POST',body});setSession({token:data.token,user:{id:data.user.id,email:data.user.email}});return data;}
export function logout(){setSession(null);}
