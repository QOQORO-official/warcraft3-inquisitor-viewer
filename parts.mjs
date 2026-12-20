export function components(g) {
 const v=g.Vertices, id=Array.from({length:v.length/3},(_,i)=>i);
 function find(x){return id[x]===x?x:id[x]=find(id[x])}
 const join=(a,b)=>id[find(a)]=find(b);
 const pos=new Map();
 for(let i=0;i<id.length;i++){
  const key=Array.from(v.subarray(i*3,i*3+3),x=>x.toFixed(3)).join();
  if(pos.has(key))join(i,pos.get(key));
  pos.set(key,i)
 }
 for(let i=0;i<g.Faces.length;i+=3){
  join(g.Faces[i],g.Faces[i+1]);join(g.Faces[i+1],g.Faces[i+2])
 }
 const sets=new Map();
 for(let i=0;i<id.length;i++){
  const key=find(i);
  if(!sets.has(key))sets.set(key,[]);
  sets.get(key).push(i)
 }
 return [...sets.values()].sort((a,b)=>b.length-a.length)
}
