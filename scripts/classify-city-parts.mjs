// Administrative parent rules cover places whose upstream feature code is PPL
// even though they are municipal districts. Never merge neighbouring cities by distance.
// Paris/Lyon/Marseille commune codes: INSEE. Tokyo special wards: Tokyo Metropolitan Government.
export function cityParents(rows){
 const parents=new Map();
 const frenchCommunes={'75056':'2988507','69123':'2996944','13055':'2995469'};
 const tokyoWards=new Set(['adachi','arakawa','bunkyo','chiyoda','chuo','edogawa','itabashi','katsushika','kita','koto','meguro','minato','nakano','nerima','ota','setagaya','shibuya','shinagawa','shinjuku','suginami','sumida','taito','toshima']);
 const normalize=name=>name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/(?:[- ]ku| city)$/,'');
 const wardCodes=new Set(rows.filter(f=>f[8]==='JP'&&f[10]==='40'&&tokyoWards.has(normalize(f[2]||''))).map(f=>f[11]).filter(Boolean));
 for(const f of rows){
  const frenchParent=f[8]==='FR'?frenchCommunes[f[13]]:undefined;
  if(frenchParent&&f[0]!==frenchParent)parents.set(f[0],frenchParent);
  if(f[8]==='JP'&&f[10]==='40'&&wardCodes.has(f[11]))parents.set(f[0],'1850147');
 }
 return parents;
}
