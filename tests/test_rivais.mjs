// Reencontros: só conta quem apareceu mais de uma vez, e as rodadas de um duelo são um encontro.
import {readFileSync} from 'node:fs';import assert from 'node:assert';
const src=readFileSync(new URL('../src/js/metricas.js',import.meta.url),'utf8');
const reencontros=new Function('CARDS',src+';return reencontros')({});
const b=(ot,min,win,m='Ranqueada',og)=>({ot,o:ot||'x',ts:min*6e4,win,m,og});
let r=reencontros([b('A',0,true),b('B',5,false),b('A',50,false),b('A',60,false),b(undefined,70,true)],'Clã');
assert.equal(r.length,1);assert.deepEqual([r[0].n,r[0].w,r[0].l,r[0].amigo],[3,1,2,false]);
r=reencontros([b('A',0,true,'Duelo'),b('A',4,false,'Duelo'),b('A',8,true,'Duelo')]);assert.equal(r.length,0);
r=reencontros([b('A',0,true,'Duelo'),b('A',4,false,'Duelo'),b('A',8,true,'Duelo'),b('A',900,false,'Troféus','Clã')],'Clã');assert.deepEqual([r[0].n,r[0].w,r[0].l,r[0].amigo],[2,1,1,true]);
console.log('OK');
