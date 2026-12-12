/** 首页的功能页：id、中文名、英文名。管理员可以设定每种订阅能用哪些；后端 accounts.TABS 要和这里一致。 */
export const TABS = [
  ["yin", "阴盘", "Yin chart"],
  ["yang", "阳盘", "Yang chart"],
  ["remedy", "化解", "Remedies"],
  ["chuxing", "出行", "Travel"],
  ["calendar", "万年历", "Calendar"],
  ["community", "求测", "Community"],
  ["ai", "AI 分析", "AI reading"],
  ["history", "历史", "History"],
  ["learn", "学习", "Learn"],
] as const;
export type Tab = (typeof TABS)[number][0];
