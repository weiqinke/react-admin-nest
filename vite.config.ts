import path from "path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
// https://vitejs.dev/config/
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import dayjs from "dayjs";
import { visualizer } from "rollup-plugin-visualizer";
import { compression } from "vite-plugin-compression2";

const dirname = path.dirname(fileURLToPath(import.meta.url));
// 配置文件会被 Vite 再打包，JSON import 会丢掉未静态引用的字段，这里直接读原文。
const packageJson = JSON.parse(readFileSync(path.join(dirname, "package.json"), "utf8"));
const { name, version } = packageJson;

const isDev = process.env.NODE_ENV === "development";
// 浏览器请求默认同源（开发 Vite 代理 / 生产 Nginx 反代 /api）。
// DEPLOY_API_ORIGIN：
//   未设置或空字符串 = 同源
//   非空 = 直连该源（需后端已开 CORS），例如 https://api.example.com
function productionApiOrigin() {
  const configured = process.env.DEPLOY_API_ORIGIN;
  if (configured === undefined || configured.trim() === "") return "";
  return configured.replace(/\/$/, "");
}
// Vite 开发/预览代理目标（仅服务端用，不打进生产包）。
const goAdminOrigin = "http://127.0.0.1:8080";
// 打进浏览器包：HTTP 默认同源；开发时 WS 直连本机 goadmin（/gows 未走 Vite 代理）。
const httpUrl = isDev ? "" : productionApiOrigin();
const wsUrl = isDev ? goAdminOrigin : productionApiOrigin();

// 开发时代理和线上 Nginx 一样带上真实 IP。浏览器和 Vite 在同一台机器时，这个地址本来就是 127.0.0.1。
function goAdminProxyEntry() {
  return {
    target: goAdminOrigin,
    changeOrigin: true,
    xfwd: true,
    configure(proxy) {
      proxy.on("proxyReq", (proxyReq, req) => {
        const raw = req.socket.remoteAddress || "";
        const ip = raw.startsWith("::ffff:") ? raw.slice(7) : raw;
        if (ip) proxyReq.setHeader("X-Real-IP", ip);
      });
      proxy.on("proxyRes", proxyRes => {
        const type = String(proxyRes.headers["content-type"] || "");
        if (type.includes("text/event-stream")) {
          proxyRes.headers["cache-control"] = "no-cache";
          proxyRes.headers["x-accel-buffering"] = "no";
        }
      });
    }
  };
}
const goAdminProxy = {
  "/api": goAdminProxyEntry(),
  "/health": goAdminProxyEntry(),
  "^/status(?:[?]|$)": goAdminProxyEntry(),
  "^/readyz(?:[?]|$)": { ...goAdminProxyEntry(), rewrite: () => "/readyz?check=mail" }
};

// pnpm 路径里可能嵌套多层 node_modules，取最后一层才是实际包名。
function packageName(id: string) {
  const normalized = id.replace(/\\/g, "/");
  const marker = "/node_modules/";
  const at = normalized.lastIndexOf(marker);
  if (at < 0) return "";
  const rest = normalized.slice(at + marker.length);
  return rest.startsWith("@") ? rest.split("/").slice(0, 2).join("/") : rest.split("/")[0];
}

export default defineConfig({
  plugins: [
    tailwindcss(),
    react(),
    // deploy/nginx.conf.example 只对 /js、/css 开 gzip_static，且没有动态 gzip。
    // 门槛降到 1KB，小包也会预压缩；压完不比原文小的跳过。图片不进这里。
    compression({
      algorithms: ["gzip"],
      include: [/\.js$/i, /\.css$/i],
      threshold: 1024,
      skipIfLargerOrEqual: true,
      logLevel: "info"
    }),
    process.env.ANALYZE === "1" &&
      visualizer({
        emitFile: false,
        filename: "analysis-chart.html",
        open: false
      })
  ],
  define: {
    // 打进浏览器包的基址：生产默认同源空字符串。代理目标 goAdminOrigin 仅用于 Vite server/preview。
    REACT_APP_API_URL: JSON.stringify(httpUrl),
    REACT_APP_WS_ORIGIN: JSON.stringify(wsUrl),
    REACT_PACKAGE: JSON.stringify({
      name,
      version,
      lastBuildTime: dayjs(new Date()).format("YYYY-MM-DD HH:mm:ss")
    })
  },
  resolve: {
    // 强制全项目使用同一份 React，避免 Vite 预构建误解析到残留的 react@18
    dedupe: ["react", "react-dom"],
    alias: {
      "@": path.resolve(dirname, "./src"),
      react: path.resolve(dirname, "node_modules/react"),
      "react-dom": path.resolve(dirname, "node_modules/react-dom"),
      "react/jsx-runtime": path.resolve(dirname, "node_modules/react/jsx-runtime.js"),
      "react/jsx-dev-runtime": path.resolve(dirname, "node_modules/react/jsx-dev-runtime.js")
    }
  },
  optimizeDeps: {
    include: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "react-dom/client"]
  },
  preview: {
    proxy: goAdminProxy
  },
  server: {
    proxy: goAdminProxy
  },
  build: {
    rolldownOptions: {
      output: {
        chunkFileNames: "js/[name]-[hash].js",
        entryFileNames: "js/[name]-[hash].js",
        assetFileNames: "[ext]/[name]-[hash].[ext]",
        manualChunks(id) {
          const pkg = packageName(id);
          // 只固定 React 运行时。antd 继续按路由自动拆，登录页不预载表格、日期、树。
          // pnpm 的目录名带 _react-dom@，按包名相等判断，避免 antd 整库进这个包。
          if (pkg === "react" || pkg === "react-dom" || pkg === "react-router" || pkg === "scheduler") return "vendor-react";
        },
        // 默认压缩器是 Oxc。显式打开 mangle / codegen，避免只传 compress 时退回未压缩产物。
        minify: {
          compress: {
            dropConsole: true,
            dropDebugger: true
          },
          mangle: true,
          codegen: true
        }
      }
    }
  }
});
