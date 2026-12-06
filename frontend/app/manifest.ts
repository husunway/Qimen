import type { MetadataRoute } from "next";

/** 可安装到手机主屏幕（PWA）；离线缓存见 public/sw.js */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "奇门遁甲排盘",
    short_name: "奇门遁甲",
    description: "阴盘、阳盘奇门遁甲排盘，奇门出行诀，四害化解与 AI 分析；断网也能排盘",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "zh-CN",
    background_color: "#eef0ec",
    theme_color: "#a5301f",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "出行诀", url: "/#chuxing" },
      { name: "阴盘", url: "/#yin" },
    ],
  };
}
