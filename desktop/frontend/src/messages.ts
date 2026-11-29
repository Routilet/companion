type Kind="success"|"progress"|"warning"|"error";
type Action={label:string;run:()=>void};
export function installMessages(status:HTMLElement,host:HTMLElement,copy:(text:string)=>Promise<unknown>){
 let timer:ReturnType<typeof setTimeout>|undefined;
 return function notify(kind:Kind,title:string,description="",detail="",action?:Action){
  clearTimeout(timer);
  if(kind==="success"||kind==="progress"){
   status.textContent=title+(description?" · "+description:"");status.dataset.kind=kind;
   if(kind==="success"){const current=status.textContent;timer=setTimeout(()=>{if(status.textContent===current)status.textContent=""},3000)}
   return;
  }
  status.textContent="";
  const signature=[kind,title,description,detail].join("\n");
  if(Array.from(host.children).some(e=>(e as HTMLElement).dataset.signature===signature))return;
  const item=document.createElement("section");item.className="message";item.dataset.kind=kind;item.dataset.signature=signature;item.setAttribute("role",kind==="error"?"alert":"status");
  const heading=document.createElement("strong");heading.textContent=title;
  const close=document.createElement("button");close.type="button";close.className="ui-button message-close";close.textContent="关闭";close.setAttribute("aria-label","关闭提示："+title);close.onclick=()=>{item.remove();host.hidden=!host.childElementCount};
  const head=document.createElement("div");head.className="message-head";head.append(heading,close);item.append(head);
  if(description){const p=document.createElement("p");p.textContent=description;item.append(p)}
  if(action){const b=document.createElement("button");b.type="button";b.className="ui-button";b.textContent=action.label;b.onclick=action.run;item.append(b)}
  if(detail){const more=document.createElement("details"),summary=document.createElement("summary"),pre=document.createElement("pre"),b=document.createElement("button");summary.textContent="详情";pre.textContent=detail;b.type="button";b.className="ui-button";b.textContent="复制详情";b.onclick=async()=>{try{await copy(detail);b.textContent="已复制"}catch{b.textContent="复制失败，请手动选择文本"}};more.append(summary,pre,b);item.append(more)}
  host.prepend(item);host.hidden=false;
 }
}
