"""调用 Claude 按 skills/yinpan 断局，以 NDJSON 事件流返回。"""

import asyncio
import json
import logging
import os
import re
from collections.abc import AsyncIterator
from dataclasses import dataclass
from functools import cache
from pathlib import Path

import anthropic

from .i18n import en_only, is_en, tr

MODEL = "claude-opus-5-5"
SKILL_DIR = Path(__file__).parent / "skills" / "yinpan"

# Vercel 函数最长运行 300 秒，留出余量，由我们自己报错而不是被直接掐断
DEADLINE_SECONDS = 285
# 思考阶段没有文字输出，定时发心跳，避免代理因空闲断开连接
HEARTBEAT_SECONDS = 10

log = logging.getLogger(__name__)


@cache
def load_skill() -> str:
    """SKILL.md 去掉 frontmatter，后接 references 下的全部参考资料。"""
    _, _, body = (SKILL_DIR / "SKILL.md").read_text("utf-8").split("---\n", 2)
    references = sorted((SKILL_DIR / "references").glob("*.md"))
    return "\n\n".join([body.strip(), *(f.read_text("utf-8").strip() for f in references)])


def build_prompt(facts: str, question: str, gender: str | None, has_birth_year: bool) -> str:
    person = [
        f"性别：{gender or '未提供'}",
        "出生年：见各干落宫" if has_birth_year else "出生年：未提供",
    ]
    prompt = f"{facts}\n\n# 求测人\n\n{'；'.join(person)}\n\n# 求测人的问题\n\n<question>\n{question}\n</question>"
    if en_only():
        return prompt + ENGLISH + ENGLISH_ONLY
    return prompt + ENGLISH if is_en() else prompt


# 英文版：盘面资料和断法不变，只改输出语言；放在用户消息末尾，系统提示仍可缓存
ENGLISH = """

# 输出语言

求测人使用英文版。全部分析用英文写，以下几点照办：

- 章节标题改用英文，编号用阿拉伯数字，顺序不变：
  ## 2. Choosing the signifiers / ## 3. State of the signifiers / ## 4. The four harms / ## 5. Judgement / ## 6. Remedies / ## 7. In one sentence
- 第四章表头用英文：Palace | Harm | Stems / gate / star involved | Touches a signifier or birth year? | Effect | Severity；程度写 Severe、Moderate、Mild。
- 盘上的天干地支、九星、八门、八神、宫名、四害名称保留中文，第一次出现时在括号里注拼音或英文意思，例如：开门 (Kai, Open gate)、乙 (Yi)、坎一宫 (Kan, palace 1)、空亡 (void)。之后可以只写中文。
- 全文约 1500 到 2200 个英文单词。"""

# 英文版：不出现汉字
ENGLISH_ONLY = """
- 求测人看不懂中文：上一条不适用，全文不要出现任何汉字。干支用拼音（如 Jia-Zi、Yi），九星用 Peng、Ren、Chong、Fu、Ying、Rui、Zhu、Xin、Qin 加 star，八门用 Open、Rest、Life、Injury、Block、View、Death、Fear 加 gate，八神用 Chief、Serpent、Moon、Harmony、Tiger、Tortoise、Earth、Heaven（阳盘的勾陈、朱雀用 Hook、Phoenix），宫名用 Kan 1、Kun 2、Zhen 3、Xun 4、Center 5、Qian 6、Dui 7、Gen 8、Li 9，四害写 void、tomb、punishment、oppressed gate。"""


@dataclass
class Backend:
    client: anthropic.AsyncAnthropic
    model: str
    foundry: bool


def foundry_base_url(link: str) -> str:
    """Foundry 门户里复制的地址常带 /v1/messages，SDK 只要到 /anthropic/ 为止。"""
    link = link.strip()
    match = re.match(r"(https://[^/]+/anthropic)(/|$)", link)
    return f"{match.group(1)}/" if match else link


def make_backend() -> Backend | None:
    """优先用 Microsoft Foundry（ANTHROPIC_FOUNDRY_API_KEY），否则用 Claude API；都没配置返回 None。"""
    model = os.environ.get("CLAUDE_MODEL", "").strip() or MODEL
    if os.environ.get("ANTHROPIC_FOUNDRY_API_KEY"):
        link = os.environ.get("ANTHROPIC_FOUNDRY_BASE_URL", "")
        # 没给地址时，SDK 从 ANTHROPIC_FOUNDRY_RESOURCE 拼出地址
        kwargs = {"base_url": foundry_base_url(link)} if link.strip() else {}
        return Backend(anthropic.AsyncAnthropicFoundry(**kwargs), model, foundry=True)
    if os.environ.get("ANTHROPIC_API_KEY"):
        return Backend(anthropic.AsyncAnthropic(), model, foundry=False)
    return None


def _event(kind: str, **data) -> dict:
    return {"type": kind, **data}


async def _generate(backend: Backend, prompt: str) -> AsyncIterator[dict]:
    # 安全分类器误拦时，由服务端换模型接着写；Foundry 不支持这个参数
    fallback = {} if backend.foundry else {
        "betas": ["server-side-fallback-2026-07-01"], "fallbacks": "default",
    }
    async with backend.client.beta.messages.stream(
        model=backend.model,
        max_tokens=32000,
        thinking={"type": "adaptive"},
        output_config={"effort": "medium"},
        system=[{"type": "text", "text": load_skill(), "cache_control": {"type": "ephemeral"}}],
        messages=[{"role": "user", "content": prompt}],
        **fallback,
    ) as stream:
        async for text in stream.text_stream:
            yield _event("text", text=text)
        message = await stream.get_final_message()

    usage = message.usage
    log.info(
        "analysis model=%s stop=%s input=%s cache_read=%s output=%s",
        message.model, message.stop_reason, usage.input_tokens,
        usage.cache_read_input_tokens, usage.output_tokens,
    )
    if message.stop_reason == "refusal":
        yield _event("error", message=tr("AI 无法回答这个问题，请换一种问法。", "The AI can't answer this question. Please rephrase it."))
    elif message.stop_reason != "end_turn":
        yield _event("error", message=tr("分析过长，没有写完，请把问题问得更具体后重试。", "The reading ran too long and didn't finish. Make the question more specific and try again."))
    else:
        yield _event("done")


async def _safe_generate(backend: Backend, prompt: str) -> AsyncIterator[dict]:
    try:
        async with asyncio.timeout(DEADLINE_SECONDS):
            async for event in _generate(backend, prompt):
                yield event
    except TimeoutError:
        yield _event("error", message=tr("分析超时，请重试，或把问题问得更具体。", "The reading timed out. Try again, or make the question more specific."))
    except (anthropic.AuthenticationError, anthropic.PermissionDeniedError):
        log.exception("Claude API credentials rejected")
        yield _event("error", message=tr("AI 服务的密钥无效，请联系网站管理员。", "The AI service key is invalid. Please contact the site admin."))
    except anthropic.RateLimitError:
        yield _event("error", message=tr("AI 服务繁忙，请稍后再试。", "The AI service is busy. Please try again later."))
    except anthropic.APIConnectionError as e:
        # 记下实际连接的地址和底层原因（DNS、TLS、超时、被防火墙拒绝……），否则无从排查
        log.exception(
            "cannot reach AI service at %s: %r (cause %r)",
            getattr(backend.client, "base_url", "?"), e, e.__cause__,
        )
        yield _event("error", message=tr("连接 AI 服务失败，请重试。", "Couldn't connect to the AI service. Please try again."))
    except anthropic.NotFoundError:
        log.exception("model or endpoint not found")
        yield _event("error", message=tr("找不到 AI 模型，请联系网站管理员检查模型部署名和地址。", "The AI model wasn't found. Ask the site admin to check the deployment name and address."))
    except anthropic.APIStatusError as e:
        log.exception("Claude API error type=%s request_id=%s", e.type, e.request_id)
        yield _event("error", message=tr("AI 服务出错，请稍后再试。", "AI service error. Please try again later."))
    except Exception:
        log.exception("analysis failed")
        yield _event("error", message=tr("分析出错，请重试。", "The reading failed. Please try again."))


async def stream_analysis(backend: Backend, prompt: str) -> AsyncIterator[str]:
    """每行一个 JSON：text（增量文字）、ping（心跳）、done、error。"""
    queue: asyncio.Queue[dict] = asyncio.Queue()

    async def produce():
        try:
            async for event in _safe_generate(backend, prompt):
                await queue.put(event)
        except Exception:
            # 兜底：生产者意外中断时也要结束事件流，否则前端只会收到心跳、一直等下去
            log.exception("analysis producer crashed")
            await queue.put(_event("error", message=tr("分析出错，请重试。", "The reading failed. Please try again.")))

    task = asyncio.create_task(produce())
    try:
        while True:
            try:
                event = await asyncio.wait_for(queue.get(), HEARTBEAT_SECONDS)
            except TimeoutError:
                event = _event("ping")
            yield json.dumps(event, ensure_ascii=False) + "\n"
            if event["type"] in ("done", "error"):
                return
    finally:
        # 用户停止或离开页面时，立即中断对 Claude 的请求
        task.cancel()
