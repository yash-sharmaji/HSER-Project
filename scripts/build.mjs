import {rm,mkdir,cp,copyFile} from 'node:fs/promises';
const path = name => new URL('../'+name, import.meta.url);
await rm(path('dist'), {recursive:true,force:true});
await mkdir(path('dist'),{recursive:true});
await copyFile(path('index.html'),path('dist/index.html'));
await cp(path('src'),path('dist/src'),{recursive:true});
console.log('Built public-only static website in dist/');
