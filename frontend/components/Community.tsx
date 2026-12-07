"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  answerPost, closePost, createPost, deleteAnswer, deletePost, fetchProfile, getPost, leaders, listPosts,
  placeText, rateAnswer, redeem, setNickname, type Post, type PostSummary, type Profile, type Which,
} from "@/lib/community";
import { getLang, useT } from "@/lib/i18n";
import { useApi } from "@/lib/useApi";
import { chartUrl, type Chart, type Settings } from "@/lib/yinpan";
import { PlateView } from "./PlateView";
import { Summary, yinJu } from "./Summary";

const LISTS: [Which, string, string][] = [
  ["open", "待预测", "Open"],
  ["closed", "已结帖", "Closed"],
  ["mine", "我发起的", "Mine"],
  ["answered", "我预测过的", "Answered"],
];

const local = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString(getLang() === "en" ? "en-CA" : "zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
};

type View = { kind: "list" } | { kind: "new" } | { kind: "post"; id: string } | { kind: "points" };

type Props = {
  time: string;
  settings: Settings;
  /** 在阴盘页打开某个求测的盘 */
  onOpen: (time: string, settings: Settings) => void;
};

/** 求测社区：分享排盘和问题，大家来预测，求测人评分，评分最高的得奖励点 */
export function Community({ time, settings, onOpen }: Props) {
  const [view, setView] = useState<View>({ kind: "list" });
  const [which, setWhich] = useState<Which>("open");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const t = useT();

  const loadProfile = useCallback(() => {
    fetchProfile().then(setProfile, (e: Error) => setError(e.message));
  }, []);
  useEffect(loadProfile, [loadProfile]);

  const go = (next: View) => {
    setError("");
    setView(next);
    scrollTo({ top: 0 });
  };

  return (
    <section className="community" aria-label={t("求测社区", "Community")}>
      <div className="cm-bar">
        {profile && (
          <span>
            {t("我是 ", "I'm ")}<b>{profile.nickname}</b>{t(" · 奖励点 ", " · points ")}<b>{profile.points}</b>
          </span>
        )}
        <span className="cm-actions">
          <button type="button" className="link" onClick={() => go({ kind: "points" })}>
            {t("奖励点与兑换", "Points & rewards")}
          </button>
          <button type="button" onClick={() => go({ kind: "new" })}>
            {t("发起求测", "Ask a question")}
          </button>
        </span>
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      {view.kind === "list" && (
        <>
          <div className="cx-gates" role="radiogroup" aria-label={t("求测列表", "Questions")}>
            {LISTS.map(([id, zh, en]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={which === id}
                className={which === id ? "active" : ""}
                onClick={() => setWhich(id)}
              >
                {t(zh, en)}
              </button>
            ))}
          </div>
          <PostList which={which} onOpen={(id) => go({ kind: "post", id })} />
        </>
      )}

      {view.kind === "new" && (
        <NewPost
          time={time}
          settings={settings}
          maxOpen={profile?.rules.max_open}
          onBack={() => go({ kind: "list" })}
          onCreated={(p) => go({ kind: "post", id: p.id })}
        />
      )}

      {view.kind === "post" && (
        <PostView
          id={view.id}
          minStars={profile?.rules.min_stars ?? 3}
          reward={profile?.rules.reward ?? 10}
          onBack={() => go({ kind: "list" })}
          onOpen={onOpen}
          onChanged={loadProfile}
        />
      )}

      {view.kind === "points" && profile && (
        <Points profile={profile} onProfile={setProfile} onBack={() => go({ kind: "list" })} />
      )}

      {profile && (
        <p className="hint">
          {t(
            `规则：求测人给每条预测打 1～5 星，结帖时评分最高（不低于 ${profile.rules.min_stars} 星）的预测得 ${profile.rules.reward} 个奖励点，并列都得。${profile.rules.points_per_10} 点换高级版 10% 折扣，最多 ${Math.max(...profile.rules.discounts)}%。每人最多同时 ${profile.rules.max_open} 个未结帖的求测。其他人只看到你的昵称、问题、起局时间和地点，看不到邮箱。预测仅供参考。`,
            `Rules: the asker rates each answer 1–5 stars. When the question closes, the top-rated answers (at least ${profile.rules.min_stars} stars) earn ${profile.rules.reward} points each, ties included. ${profile.rules.points_per_10} points buy a 10% Premium discount, up to ${Math.max(...profile.rules.discounts)}%. Each person can have up to ${profile.rules.max_open} open questions. Others see only your nickname, question, chart time and place, never your email. Answers are for reference only.`,
          )}
        </p>
      )}
    </section>
  );
}

function PostList({ which, onOpen }: { which: Which; onOpen: (id: string) => void }) {
  const [state, setState] = useState<{ which: Which; posts: PostSummary[] | null; error: string } | null>(null);
  const [tick, setTick] = useState(0);
  const t = useT();

  useEffect(() => {
    let cancelled = false;
    listPosts(which).then(
      (posts) => !cancelled && setState({ which, posts, error: "" }),
      (e: Error) => !cancelled && setState({ which, posts: null, error: e.message }),
    );
    return () => {
      cancelled = true;
    };
  }, [which, tick]);

  if (!state || state.which !== which) return <p className="hint" role="status">{t("正在读取……", "Loading…")}</p>;
  if (state.error) return <p className="error" role="alert">{state.error}</p>;
  const posts = state.posts ?? [];
  return (
    <>
      <button type="button" className="link refresh" onClick={() => setTick(tick + 1)}>
        {t("刷新", "Refresh")}
      </button>
      {posts.length === 0 ? (
        <p className="hint">
          {which === "open"
            ? t("现在没有待预测的求测。点“发起求测”分享你的盘和问题。", "No open questions right now. Tap “Ask a question” to share your chart and question.")
            : t("这里还没有内容。", "Nothing here yet.")}
        </p>
      ) : (
        <ul className="cm-list">
          {posts.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onOpen(p.id)}>
                <b>{p.question}</b>
                <span className="hint">
                  {p.mine ? t("我", "me") : p.nickname} · {local(p.created)} · {t(`${p.answers} 条预测`, `${p.answers} answers`)}
                  {p.status === "closed" && t(" · 已结帖", " · closed")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function NewPost({
  time, settings, maxOpen, onBack, onCreated,
}: {
  time: string;
  settings: Settings;
  maxOpen?: number;
  onBack: () => void;
  onCreated: (p: Post) => void;
}) {
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const t = useT();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onCreated(await createPost(question.trim(), time, settings));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <form className="cm-form" onSubmit={submit}>
      <h2>{t("发起求测", "Ask a question")}</h2>
      <p>
        {t("分享当前的盘：起局 ", "Share the current chart: cast ")}<b>{time.replace("T", " ")}</b>, {placeText(settings)}.
        <br />
        <span className="hint">
          {t(
            "要换时间或地点，先到“阴盘”页调好再回来。不会分享姓名、出生年等个人信息。",
            "To change the time or place, set it on the Yin chart tab first, then come back. Your name, birth year and other personal details aren't shared.",
          )}
        </span>
      </p>
      <label className="field">
        {t("问题（4～1000 字）", "Question (4–1000 characters)")}
        <textarea
          required
          minLength={4}
          maxLength={1000}
          rows={4}
          value={question}
          placeholder={t("例如：这次面试能否通过？请说明用神和依据。", "For example: will I pass this interview? Please explain the signifiers and your reasoning.")}
          onChange={(e) => setQuestion(e.target.value)}
        />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="buttons">
        <button type="submit" disabled={busy || question.trim().length < 4}>
          {busy ? t("正在发布……", "Posting…") : t("发布", "Post")}
        </button>
        <button type="button" onClick={onBack}>
          {t("取消", "Cancel")}
        </button>
      </div>
      {maxOpen && <p className="hint">{t(`每人最多同时 ${maxOpen} 个未结帖的求测。`, `Up to ${maxOpen} open questions per person.`)}</p>}
    </form>
  );
}

function Stars({ value, onRate, disabled }: { value: number | null; onRate?: (n: number) => void; disabled?: boolean }) {
  const t = useT();
  if (!onRate) {
    return value ? <span className="cm-stars" aria-label={t(`${value} 星`, `${value} stars`)}>{"★".repeat(value)}{"☆".repeat(5 - value)}</span> : null;
  }
  return (
    <span className="cm-stars" role="radiogroup" aria-label={t("评分", "Rating")}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={t(`${n} 星`, `${n} stars`)}
          disabled={disabled}
          className={value !== null && n <= value ? "on" : ""}
          onClick={() => onRate(n)}
        >
          {value !== null && n <= value ? "★" : "☆"}
        </button>
      ))}
    </span>
  );
}

function PostView({
  id, minStars, reward, onBack, onOpen, onChanged,
}: {
  id: string;
  minStars: number;
  reward: number;
  onBack: () => void;
  onOpen: (time: string, settings: Settings) => void;
  onChanged: () => void;
}) {
  const [post, setPost] = useState<Post | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const t = useT();

  useEffect(() => {
    let cancelled = false;
    getPost(id).then(
      (p) => !cancelled && setPost(p),
      (e: Error) => !cancelled && setError(e.message),
    );
    return () => {
      cancelled = true;
    };
  }, [id]);

  const chart = useApi<Chart>(post ? chartUrl("/api/yinpan", post.time, post.settings) : null);

  async function run(action: () => Promise<Post | null>) {
    setBusy(true);
    setError("");
    try {
      const next = await action();
      if (next) setPost(next);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (!post) {
    return (
      <>
        <button type="button" className="link" onClick={onBack}>{t("‹ 返回列表", "‹ Back to list")}</button>
        {error ? <p className="error" role="alert">{error}</p> : <p className="hint" role="status">{t("正在读取……", "Loading…")}</p>}
      </>
    );
  }

  const open = post.status === "open";
  const top = leaders(post.answers, minStars);
  const canAnswer = open && !post.mine && !post.answered;
  const anyRated = post.answers.some((a) => a.stars);

  return (
    <article className="cm-post">
      <button type="button" className="link" onClick={onBack}>{t("‹ 返回列表", "‹ Back to list")}</button>
      <h2>{post.question}</h2>
      <p className="hint">
        {post.mine ? t("我", "me") : post.nickname} {t("发起于", "asked")} {local(post.created)} · {t("起局", "cast")}{" "}
        {post.time.replace("T", " ")} · {placeText(post.settings)} ·{" "}
        {open ? t("待预测", "open") : t(`已结帖 ${local(post.closed)}`, `closed ${local(post.closed)}`)}
      </p>

      {chart.error && <p className="error">{chart.error}</p>}
      {chart.data && (
        <>
          <Summary chart={chart.data} ju={yinJu(chart.data)} />
          <PlateView plate={chart.data.plate} withHidden />
        </>
      )}
      <p>
        <button type="button" className="link" onClick={() => onOpen(post.time, post.settings)}>
          {t("在阴盘页打开这个盘（看详解、做 AI 分析）", "Open this chart on the Yin chart tab (details, AI reading)")}
        </button>
      </p>

      <h3>{t("预测", "Answers")} ({post.answers.length})</h3>
      {post.answers.length === 0 && <p className="hint">{t("还没有人预测。", "No answers yet.")}</p>}
      <ul className="cm-answers">
        {post.answers.map((a) => (
          <li key={a.id} className={(open ? top.has(a.id) : a.rewarded > 0) ? "lead" : ""}>
            <p className="cm-meta">
              <b>{a.mine ? t("我", "me") : a.nickname}</b>
              <span className="hint">{local(a.created)}</span>
              {post.mine && open ? (
                <Stars value={a.stars} disabled={busy} onRate={(n) => run(() => rateAnswer(post.id, a.id, n))} />
              ) : (
                <Stars value={a.stars} />
              )}
              {a.rewarded > 0 && <span className="cm-reward">+{a.rewarded}{t(" 奖励点", " points")}</span>}
              {open && top.has(a.id) && <span className="hint">{t("目前最高", "top so far")}</span>}
            </p>
            <p className="cm-text">{a.text}</p>
            {(post.admin || (a.mine && open && !a.stars)) && (
              <button
                type="button"
                className="link"
                disabled={busy}
                onClick={() => confirm(t("删除这条预测？", "Delete this answer?")) && run(() => deleteAnswer(post.id, a.id))}
              >
                {t("删除", "Delete")}
              </button>
            )}
          </li>
        ))}
      </ul>

      {canAnswer && (
        <form
          className="cm-form"
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => answerPost(post.id, text.trim())).then((ok) => ok && setText(""));
          }}
        >
          <label className="field">
            {t("我的预测（10～2000 字，写明用神和依据）", "My answer (10–2000 characters; give the signifiers and your reasoning)")}
            <textarea
              required
              minLength={10}
              maxLength={2000}
              rows={5}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <button type="submit" disabled={busy || text.trim().length < 10}>
            {t("提交预测", "Submit answer")}
          </button>
        </form>
      )}
      {open && post.mine && (
        <div className="cm-close">
          <p className="hint">
            {t(
              `给每条预测打星；结帖后评分最高（不低于 ${minStars} 星）的预测得 ${reward} 个奖励点，结帖后不能再改。`,
              `Rate each answer. When you close, the top-rated answers (at least ${minStars} stars) earn ${reward} points; ratings can't change after closing.`,
            )}
          </p>
          <button
            type="button"
            disabled={busy || (post.answers.length > 0 && !anyRated)}
            onClick={() =>
              confirm(
                post.answers.length
                  ? t("结帖并发放奖励点？结帖后不能再评分。", "Close and award points? Ratings can't change afterwards.")
                  : t("没有人预测，确定结帖？", "No one has answered. Close anyway?"),
              ) &&
              void run(() => closePost(post.id)).then((ok) => ok && onChanged())
            }
          >
            {t("结帖", "Close")}
          </button>
          {post.answers.length > 0 && !anyRated && <span className="hint">{t(" 请先评分", " Rate first")}</span>}
        </div>
      )}
      {(post.admin || (post.mine && post.answers.length === 0)) && (
        <p>
          <button
            type="button"
            className="link"
            disabled={busy}
            onClick={() =>
              confirm(t("删除这个求测？", "Delete this question?")) &&
              void run(() => deletePost(post.id).then(() => null)).then((ok) => ok && onBack())
            }
          >
            {t("删除求测", "Delete question")}
          </button>
        </p>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </article>
  );
}

function Points({ profile, onProfile, onBack }: { profile: Profile; onProfile: (p: Profile) => void; onBack: () => void }) {
  const [nickname, setNick] = useState(profile.nickname);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const { rules } = profile;
  const cost = (percent: number) => (percent / 10) * rules.points_per_10;
  const t = useT();

  async function run(action: () => Promise<Profile>, done: string) {
    setBusy(true);
    setMessage(null);
    try {
      onProfile(await action());
      setMessage({ error: false, text: done });
    } catch (e) {
      setMessage({ error: true, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="cm-points">
      <button type="button" className="link" onClick={onBack}>{t("‹ 返回列表", "‹ Back to list")}</button>
      <h2>{t("奖励点与兑换", "Points & rewards")}</h2>
      <p>
        {t("现有 ", "You have ")}<b>{profile.points}</b>
        {t(` 点，累计获得 ${profile.earned} 点。`, ` points; ${profile.earned} earned in total.`)}
      </p>

      <form
        className="cm-nick"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => setNickname(nickname.trim()), t("昵称已更新。以后的求测和预测用新昵称。", "Nickname updated. New questions and answers will use it."));
        }}
      >
        <label className="field">
          {t("昵称（2～16 字，其他人看到的名字）", "Nickname (2–16 characters, what others see)")}
          <input value={nickname} maxLength={16} onChange={(e) => setNick(e.target.value)} />
        </label>
        <button type="submit" disabled={busy || nickname.trim() === profile.nickname || nickname.trim().length < 2}>
          {t("保存", "Save")}
        </button>
      </form>

      <h3>{t("兑换高级版折扣券", "Redeem a Premium discount coupon")}</h3>
      <div className="buttons">
        {rules.discounts.map((p) => (
          <button
            key={p}
            type="button"
            disabled={busy || profile.points < cost(p)}
            onClick={() =>
              confirm(t(`用 ${cost(p)} 点兑换一张高级版 ${p}% 折扣券？`, `Spend ${cost(p)} points on a ${p}% Premium discount coupon?`)) &&
              void run(() => redeem(p), t("兑换成功。", "Redeemed."))
            }
          >
            {t(`${p}% 折扣 · ${cost(p)} 点`, `${p}% off · ${cost(p)} points`)}
          </button>
        ))}
      </div>
      {message && <p className={message.error ? "error" : "ok"} role={message.error ? "alert" : "status"}>{message.text}</p>}

      <h3>{t("我的折扣券", "My coupons")}</h3>
      {profile.coupons.length === 0 ? (
        <p className="hint">{t("还没有折扣券。", "No coupons yet.")}</p>
      ) : (
        <ul className="cm-coupons">
          {[...profile.coupons].reverse().map((c) => (
            <li key={c.id} className={c.used ? "used" : ""}>
              <b>{t(`高级版 ${c.percent}% 折扣`, `Premium ${c.percent}% off`)}</b> · {t("券号", "code")} {c.id} · {local(c.created)}
              {c.used ? t(` · 已于 ${local(c.used_at)} 使用`, ` · used ${local(c.used_at)}`) : t(" · 未使用", " · unused")}
            </li>
          ))}
        </ul>
      )}
      <p className="hint">{t("升级高级版时把券号告诉管理员，按折扣价升级后管理员会把券标为已用。", "When upgrading to Premium, give the admin your coupon code; after upgrading at the discount, the admin marks it used.")}</p>
    </section>
  );
}
