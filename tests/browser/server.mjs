import { createServer as createHttpServer } from "node:http";
import { fileURLToPath, URL } from "node:url";
import { transformAsync } from "@babel/core";
import { createServer } from "vite";

const root = fileURLToPath(new URL(".", import.meta.url));

// The real one, and it stops at everything that it cannot compile.
const reactCompiler = {
  name: "react-compiler",
  enforce: "pre",
  transform: async (code, file) => {
    if (!/\/tests\/browser\/src\/[\w/]+\.tsx$/.test(file)) {
      return null;
    }

    const compiled = await transformAsync(code, {
      filename: file,
      babelrc: false,
      configFile: false,
      sourceMaps: true,
      parserOpts: { plugins: ["typescript", "jsx"] },
      plugins: [
        ["babel-plugin-react-compiler", { panicThreshold: "all_errors" }],
      ],
    });

    return { code: compiled.code, map: compiled.map };
  },
};

const vite = await createServer({
  root,
  configFile: false,
  appType: "custom",
  // Nothing is edited while the tests run, and a reload would end one in the middle.
  server: { middlewareMode: true, hmr: false, watch: null },
  resolve: { alias: { src: `${root}src` } },
  plugins: [reactCompiler],
});

const PAGE = `<!doctype html>
<html lang="en">
  <head><title>Tact</title><link rel="icon" href="data:," /></head>
  <body>
    <div id="root">app</div>
    <script type="module" src="/src/client.tsx"></script>
  </body>
</html>`;

// Renders on the server for real, so that the page in the browser has something to match.
const answer = async (request, response) => {
  const { render } = await vite.ssrLoadModule("/src/server.tsx");
  const page = await vite.transformIndexHtml(request.url, PAGE);

  response.setHeader("content-type", "text/html; charset=utf-8");
  response.end(page.replace("app</div>", () => `${render()}</div>`));
};

createHttpServer((request, response) => {
  vite.middlewares(request, response, () => {
    answer(request, response).catch((error) => {
      response.statusCode = 500;
      response.end(String(error));
    });
  });
}).listen(4174, "127.0.0.1");
