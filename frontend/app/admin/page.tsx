import type { Metadata } from "next";
import { Admin } from "@/components/Admin";

export const metadata: Metadata = { title: "管理 · 奇门遁甲排盘" };

export default function AdminPage() {
  return (
    <main>
      <Admin />
    </main>
  );
}
