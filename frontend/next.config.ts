import type { NextConfig } from "next";

const backend = process.env.BACKEND_URL ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  // 浏览器只访问 Next.js，同源转发到 Python 后端，不需要配置 CORS
  // Service Worker 不能被浏览器或 CDN 长期缓存，否则更新不了
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
  // 用 fallback：先让 Next.js 自己的路由（包括动态的内置万年历 API /api/almanac/...）匹配，其余 /api 再转给后端
  async rewrites() {
    return { beforeFiles: [], afterFiles: [], fallback: [{ source: "/api/:path*", destination: `${backend}/api/:path*` }] };
  },
  // 配置了独立的万年历服务时，万年历页改为经 /api/almanac 取数据（构建时决定）
  env: { NEXT_PUBLIC_ALMANAC_REMOTE: process.env.ALMANAC_REMOTE_URL ? "1" : "" },
};

export default nextConfig;
