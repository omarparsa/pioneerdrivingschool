"use strict";
const $ = id => document.getElementById(id);
let token, timer, records = [], session = 0;
function resetTimer() {
  clearTimeout(timer);
  if (token) timer = setTimeout(signOut, 10*60*1000);
}
function clearDetail(){
  $("detail").hidden = true;
  for(const id of ["title","info","terms"]) $(id).replaceChildren();
}
function signOut(){
  session++;
  token = "";
  records = [];
  clearDetail();
  $("search").value = $("password").value = $("status").textContent = $("count").textContent = "";
  $("rows").replaceChildren();
  $("login").hidden = false;
  $("list").hidden = $("logout").hidden = true;
  resetTimer();
}
async function api(query){
  const response = await fetch("/.netlify/functions/records",{
    method:"POST",cache:"no-store",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
    body:JSON.stringify(query)
  });
  if(!response.ok) throw Error(response.status===401?"Incorrect password.":response.status===429?"Please wait a minute before retrying.":"Unable to load records. Please retry.");
  return response.json();
}
function date(value){
  return new Date(value).toLocaleString("en-US",{timeZone:"America/Los_Angeles",timeZoneName:"short"});
}
function element(tag,value){
  const el=document.createElement(tag);
  el.textContent=value;
  return el;
}
function render(){
  const term=$("search").value.trim().toLowerCase();
  const matches=records.filter(r=>(r.name+" "+r.reference).toLowerCase().includes(term));
  $("count").textContent=matches.length+" of "+records.length+" records · Newest first";
  $("rows").replaceChildren();
  for(const r of matches){
    const row=element("button","");
    row.append(element("strong",r.name),element("span",r.package),element("small",date(r.submittedAt)));
    row.onclick=()=>openRecord(r.reference);
    $("rows").append(row);
  }
}
async function load(){
  const current=++session;
  $("status").textContent="Loading enrollments…";
  const entries=[];
  try {
    let total;
    do {
      const page=await api({offset:entries.length});
      if(current!==session)return;
      entries.push(...page.rows);
      total=page.total;
      if(!page.rows.length)break;
    } while(entries.length<total);
    records=entries.sort((a,b)=>b.submittedAt.localeCompare(a.submittedAt));
    $("status").textContent="";
    $("login").hidden=true;
    $("list").hidden=$("logout").hidden=false;
    resetTimer();
    render();
  } catch(error){
    if(current!==session)return;
    signOut();
    $("status").textContent=error.message;
  }
}
async function openRecord(reference){
  const current=++session;
  $("status").textContent="Opening record…";
  try{
    const r=await api({reference});
    if(current!==session)return;
    clearDetail();
    $("status").textContent="";
    $("title").textContent=r.name||r.signature;
    const fields={reference:"Reference",submittedAt:"Signed (Pacific time)",package:"Package",email:"Email",phone:"Phone",city:"Pickup city",availability:"Availability",dob:"Date of birth",documentType:"Document",documentNumber:"Permit / license number",issued:"Issue date",expires:"Expiration date",support:"Driving support",notes:"Support notes",safety:"Safety confirmed",emergencyName:"Emergency contact",relationship:"Relationship",emergencyPhone:"Emergency phone",signature:"Student signature",agreement:"Terms accepted"};
    if(r.guardianName) Object.assign(fields,{guardianName:"Guardian",guardianPhone:"Guardian phone",guardianSignature:"Guardian signature",consent:"Guardian consent"});
    r.reference=reference;
    r.submittedAt=date(r.submittedAt);
    for(const [key,label] of Object.entries(fields)){
      const group=document.createElement("div");
      group.append(element("dt",label),element("dd",r[key]===true?"Yes":r[key]||"Not recorded"));
      $("info").append(group);
    }
    $("terms").textContent=r.terms.replace(/<\/h2>|<\/p>/gi,"\n").replace(/<[^>]+>/g,"").replace(/\n +/g,"\n").replaceAll("&amp;","&");
    $("list").hidden=true;
    $("detail").hidden=false;
    window.scrollTo(0,0);
  }catch(error){if(current===session)$("status").textContent=error.message}
}
$("login").onsubmit=e=>{
  e.preventDefault();
  token=$("password").value.trim();
  $("password").value="";
  load();
};
$("refresh").onclick=load;
$("search").oninput=render;
$("logout").onclick=signOut;
$("back").onclick=()=>{clearDetail();$("list").hidden=false};
$("print").onclick=()=>window.print();
for(const event of ["keydown","pointerdown","scroll"]) window.addEventListener(event,resetTimer);
window.addEventListener("pagehide",signOut);
