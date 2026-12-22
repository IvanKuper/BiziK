// Serves the built client (CRA "build" or Vite "dist", whichever exists) with the single-page-app fallback.
const http = require("http");
const fs = require("fs");
const path = require("path");

const root = ["build", "dist"].map((d) => path.join(__dirname, "..", "BiziK-Client", d)).find((d) => fs.existsSync(d));
if (!root) throw new Error("Build the client first: cd BiziK-Client && REACT_APP_API=http://127.0.0.1:5800/api/ npm run build");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff", ".webp": "image/webp" };

http
  .createServer((req, res) => {
    const file = path.join(root, path.normalize(decodeURIComponent(req.url.split("?")[0])));
    const target = file.startsWith(root) && fs.existsSync(file) && fs.statSync(file).isFile() ? file : path.join(root, "index.html");
    res.writeHead(200, { "content-type": types[path.extname(target)] || "application/octet-stream" });
    fs.createReadStream(target).pipe(res);
  })
  .listen(5801, "127.0.0.1", () => console.log("client on 5801 from " + root));
