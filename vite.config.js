import {cpSync, readFileSync, readdirSync} from 'node:fs';
import {resolve, sep} from 'node:path';
import {defineConfig,loadEnv} from 'vite';

// The normal build publishes every review gallery. The optional game build
// keeps the public files and the reviews linked from the in-game credits.
export default defineConfig(({command, mode}) => {
  const conversationDev={name:'june-conversation-dev',configureServer(server){
    let handler;
    server.middlewares.use('/api/june-chat',async(req,res,next)=>{
      if(!handler){const {createJuneChatHandler}=await import('./api/june-chat.js');handler=createJuneChatHandler({env:{...loadEnv(mode,process.cwd(),''),...process.env}});}
      return handler(req,res);
    });
  }};
  const entries={rollupOptions:{input:{game:resolve('index.html'),controller:resolve('controller.html')}}};
  if (command !== 'build' || mode !== 'game') return {build:entries,plugins:command==='serve'?[conversationDev]:[]};
  return {
    publicDir: false,
    build: {...entries,outDir: 'dist-game'},
    plugins: [{
      name: 'copy-game-public-files',
      writeBundle(options) {
        const publicDir = resolve('public');
        const reviewDir = resolve(publicDir, 'review');
        const linkedReviews = new Set();
        for (const page of ['credits.html', 'reference-study.html', 'liminal-notes.html']) {
          const html = readFileSync(resolve(publicDir, page), 'utf8');
          for (const match of html.matchAll(/\/review\/([^"'<>\s]+)/g)) {
            linkedReviews.add(resolve(reviewDir, match[1]));
          }
        }
        // This gallery constructs its image names in JavaScript.
        if (linkedReviews.has(resolve(reviewDir, 'grass-density.html'))) {
          for (const name of readdirSync(reviewDir)) {
            if (name.startsWith('grass-')) linkedReviews.add(resolve(reviewDir, name));
          }
        }
        cpSync(publicDir, options.dir, {
          recursive: true,
          filter: source => !source.startsWith(reviewDir + sep) || linkedReviews.has(source)
            || [...linkedReviews].some(path => path.startsWith(source + sep)),
        });
      },
    }],
  };
});
