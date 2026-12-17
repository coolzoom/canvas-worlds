import {readFileSync as read,writeFileSync as save,existsSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve,join} from 'node:path';

export const here=fileURLToPath(new URL('.',import.meta.url));
export const catalog=JSON.parse(read(join(here,'catalog.json')));
export const locationOf=row=>resolve(here,'../scenes',row.slug);
export const symbolic=row=>[7,58].includes(row.no);
export const hash=path=>createHash('sha256').update(read(path)).digest('hex');
export const number=n=>('0'+n).slice(-2);
export const entry=row=>row.no===27?'venus-ensemble.html':'study.html';
export const notes={
 1:'普拉多藏双幅油画，区别于 1504 年版画',3:'馆内实拍，保留画框',7:'花环与织物替代敏感情节',9:'馆内实拍，画作占画面的一部分',10:'波提切利横幅，原文裁去两翼',11:'对应 The Nymphaeum',15:'实拍含画框',18:'对应 At the Thermae',21:'采用皇家收藏版',22:'两块独立画板，按原文左右次序陈列',26:'与 35 同作，保留两份取景',27:'保留原场景全部三页',28:'布尔萨大浴池',29:'古罗马市场版',32:'采用原文图像匹配度更高的版本',35:'与 26 同作',36:'馆内实拍，含画框',41:'补回原文裁去的边缘',46:'实拍含画框',49:'外部预览小于原文，需补高清竖幅',50:'Culture.pl 同画图版，待寻更大版本',51:'文章封面复用此图',58:'以面具与分立雕塑改编',69:'原文件缺失，按费城馆藏、1887 年和题名补配',70:'原文件缺失，按考文垂馆藏、1898 年和题名补配'
};
export function progress(){
 const record=JSON.parse(read(join(here,'review.json')));
 const report=join(here,'verification.json');
 const landmarks=JSON.parse(read(join(here,'directions.json')));
 const tests=existsSync(report)?JSON.parse(read(report)):{};
 const rows=[];
 let found=0,built=0,depth=0,verified=0;
 const lines=catalog.map(row=>{
  const {no:n,slug,title,artist,ref,sources}=row;
  const folder=locationOf(row), file=name=>join(folder,name), venus=n===27;
  const exists=name=>existsSync(file(name)) && statSync(file(name)).size>100;
  const local=sources.length && sources.every(s=>existsSync(resolve(here,s.path)) && hash(resolve(here,s.path))===s.sha256);
  const sourced=local && sources.every(s=>s.page);
  const relief=venus?exists('index.html'):!symbolic(row)&&sources.every((s,i)=>exists('relief'+i+'.bin')&&exists('texture'+i+'.jpg')&&read(file('relief'+i+'.sha256'),'utf8').trim()===s.sha256);
  const ready=exists(entry(row)), tested=ready&&tests[n]?.hash===hash(file(entry(row)));
  found+=+!!sourced; depth+=+!!relief;built+=+ready;verified+=+tested;
  const src=sources.map(s=>{
   const dims=s.width+'×'+s.height;
   return s.page?'['+dims+']('+s.page+')':'文章配图 '+dims;
  }).join(' · ');
  const current=record[n];
  const next=!sourced?'补图':!ready?'构建':!tested?'离线检查':current?.next||'逐人校姿、检查遮挡';
  rows.push({id:number(n),title,artist,ref,next,sources,ready,verified:!!tested,sourced:!!sourced,
   marked:!!current,note:[notes[n],current?.note].filter(Boolean).join(' · '),
   people:venus?22:row.cast.length,relief:symbolic(row)?'象征版':relief?'已生成':'待生成',
   href:'../scenes/'+slug+'/'+entry(row)});
  const label='['+title+'](scenes/'+slug+'/README.md)';
  const matched=venus?'手工':symbolic(row)?'象征版':Object.keys(landmarks[n]||{}).length+'/'+row.cast.length;
  return '| '+[number(n),label,artist,ref,src+(local?'':' ⚠ 缺件或哈希不符'),symbolic(row)?'象征版':relief?'已生成':'待生成',ready?(venus?'原版 22':row.cast.length)+' 人':'待构建',matched,tested?'通过':'待测',next,[notes[n],current?.note].filter(Boolean).join(' · ')].join(' | ')+' |';
 });
 save(resolve(here,'../PROGRESS.md'),`# 画境漫游 · 70 幅作品进度

[生成本地画廊与筛选表](collection/README.md) · [逐件图源、SHA-256 与布景](collection/catalog.json) · [人物衣着记录](collection/costumes.json)

共 70 个编号，按原文顺序保留。已取得外部图版或原项目原图 ${found}/70，浮雕 ${depth}/68，场景页面 ${built}/70，浏览器检查 ${verified}/70。07 和 58 仅做象征性场景。每行的尺寸链接指向来源，标题打开场景说明。构建后可用 collection/gallery.html 浏览，用 collection/progress.html 筛选。

接续时先看“下一步”。人工记录保存在 [review.json](collection/review.json)，可独立修改，不会被重建覆盖。\n\n“关键点”列记录取得候选骨骼点的人数与建模人数，未检测部分依靠已有姿势和人工调整。“通过”只记录与当前 HTML 哈希一致的离线浏览器检查。新场景是可调姿的群像初稿，人物数为已建模数量。造型、服饰、环境及背面仍需逐幅精修。题名和作者沿用文章索引，涉及不同版本时以来源页为准。

| 号 | 作品 | 原文作者 | 原文文件 | 图源与像素 | 浮雕 | 360° | 关键点 | 离线检查 | 下一步 | 说明 |
|---|---|---|---|---|---|---|---|---|---|---|
${lines.join('\n')}
`);
 const info=JSON.stringify({rows,found,depth,built,verified}).replace(/</g,'\\u003c');
 save(join(here,'progress.html'),read(join(here,'report.template.html'),'utf8').replace('__REPORT__',()=>info));
 console.log({found,depth,built,verified});
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url))progress();
