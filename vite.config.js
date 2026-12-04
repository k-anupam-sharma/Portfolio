import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
const sections = ['work', 'wins', 'spline'];
export default defineConfig({
  appType:'mpa',
  server: {host:'0.0.0.0',port:3000,strictPort:true,allowedHosts:true},
  plugins:[{
    name:'portfolio-sections',
    transformIndexHtml:{order:'pre',handler(html){
      for (const name of sections) html = html.replace(`<!-- section:${name} -->`, () => readFileSync(new URL(`./sections/${name}.html`,import.meta.url),'utf8'));
      return html;
    }},
    handleHotUpdate({file,server}) {if(file.includes('/sections/')) server.ws.send({type:'full-reload'});}
  }]
});
