// server.js
require("dotenv").config({
  path: ".env",
  processEnv: process.env,
  quiet: true,
});
const http = require("http");
const app = require("./app");

const PORT = process.env.PORT || 3000;
const HOST = "0.0.0.0";

const server = http.createServer(app);
server.listen(PORT, HOST, () => {
  console.log(`Server listening at http://${HOST}:${PORT}`);
});
