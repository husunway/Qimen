"""管理页的 AI 助手：为宗教节日起草简介和仪轨（预填），校对管理员写的文字（只改错字、语法、标点），
或把中文资料译成英文（英文版万年历用）。

起草时中英文一起写；校对时两种语言各自校对；翻译只填中文已有、英文还空着的栏。
用与 AI 分析相同的模型配置（analysis.make_backend）。返回的只是草稿，管理员检查后自己保存；
保存时英文还空着，api.py 会先调 translate 补上。
"""

import asyncio
import json
import logging
from typing import Annotated, Literal

import anthropic
from fastapi import HTTPException
from pydantic import BaseModel, StringConstraints

from .analysis import Backend
from .i18n import tr

log = logging.getLogger(__name__)

TIMEOUT_SECONDS = 120

Mode = Literal["draft", "polish", "translate"]
FIELDS = ("intro", "ritual", "name_en", "intro_en", "ritual_en")
LongText = Annotated[str, StringConstraints(max_length=3000)]


class FestivalAIRequest(BaseModel):
    mode: Mode
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=40)]
    religion: Literal["buddhist", "taoist", "confucian", "other"]
    dates: Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)] = ""  # 农历日期，如“四月初八”
    intro: LongText = ""
    ritual: LongText = ""
    name_en: Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)] = ""
    intro_en: LongText = ""
    ritual_en: LongText = ""


RELIGION_ZH = {"buddhist": "佛教", "taoist": "道教", "confucian": "儒家", "other": "其他宗教或民间信仰"}

SCHEMA = {
    "type": "object",
    "properties": {k: {"type": "string"} for k in FIELDS},
    "required": list(FIELDS),
    "additionalProperties": False,
}

SYSTEM = """你是熟悉佛教、道教、儒家与中国民间信仰的编辑兼中英翻译，为一个农历万年历网站撰写、校对和翻译宗教节日资料。资料由网站管理员审阅后发布，读者是一般大众，网站有中文版和英文版。

写作原则：
- 准确第一。只写有普遍共识的内容；对有不同说法的（如诞辰日期、由来），写明“一说”或并列各说；不确定的细节宁可不写，不要编造经典名称、典故、人物或年代。
- 语气平实、中立、尊重，不宣扬灵验，不作“必得福报”之类的承诺，不贬低任何宗教。
- 不用 Markdown（不要标题、粗体、列表符号）；分点时每点单独一行即可。
- 英文：自然流畅的英文，面向不懂中文的读者；神佛、经典用通行的英文译名（如 Guanyin Bodhisattva、the Heart Sutra），没有通行译名的用拼音加简短说明。英文栏里不要出现汉字。

输出 JSON 的五个栏：intro（中文简介）、ritual（中文仪轨）、name_en（节日的英文名）、intro_en（英文简介）、ritual_en（英文仪轨）。"""

DRAFT = """请为下面这个节日起草中英文资料。

节日：{name}
宗教：{religion}
农历日期：{dates}

- intro：这个节日纪念谁或什么、由来与意义，约 100～220 字。
- ritual：信众当天常见的做法，如上香、供养、诵经（写出常诵的经名，仅限确有共识的）、持斋、礼拜、法会、民俗活动等，约 80～200 字，可每项一行。
- name_en：节日的英文名，如 Birthday of Guanyin Bodhisattva。
- intro_en、ritual_en：上面两段的英文版，意思一致，分行一致。
{existing}"""

POLISH = """请校对下面的节日资料（节日：{name}，{religion}）。

只改：错别字、拼写、语法错误、标点符号、明显不通顺的句子。不要改动意思，不要增删内容，不要改写风格，不要换语言，保留原有的分行。没有问题的栏原样返回；原文为空的栏返回空字符串。

{fields}"""

TRANSLATE = """请把下面的节日资料译成英文（节日：{name}，{religion}）。

只翻译，不增删内容，保留原有的分行。已有英文的栏原样返回；中文原文为空的栏返回空字符串；intro、ritual 两个中文栏原样返回。

{fields}"""


def _block(label: str, text: str) -> str:
    return f"{label}：\n<<<\n{text.strip()}\n>>>"


def build_prompt(req: FestivalAIRequest) -> str:
    religion = RELIGION_ZH[req.religion]
    if req.mode == "polish":
        fields = "\n\n".join(_block(k, getattr(req, k)) for k in FIELDS)
        return POLISH.format(name=req.name, religion=religion, fields=fields)
    if req.mode == "translate":
        fields = "\n\n".join(_block(k, getattr(req, k)) for k in ("name", *FIELDS))
        return TRANSLATE.format(name=req.name, religion=religion, fields=fields)
    existing = ""
    if any(getattr(req, k).strip() for k in FIELDS):
        written = "\n".join(f"{k}：{getattr(req, k).strip() or '（空）'}" for k in FIELDS)
        existing = f"\n管理员已写了一些内容，请以此为基础补充完善，保留其中正确的说法：\n{written}\n"
    return DRAFT.format(name=req.name, religion=religion, dates=req.dates or "（未提供）", existing=existing)


async def run(backend: Backend, req: FestivalAIRequest) -> dict:
    prompt = build_prompt(req)
    try:
        async with asyncio.timeout(TIMEOUT_SECONDS):
            message = await backend.client.messages.create(
                model=backend.model,
                max_tokens=4000,
                system=SYSTEM,
                messages=[{"role": "user", "content": prompt}],
                output_config={"effort": "low", "format": {"type": "json_schema", "schema": SCHEMA}},
            )
    except TimeoutError:
        raise HTTPException(504, tr("AI 超时，请重试。", "The AI timed out. Please try again.")) from None
    except (anthropic.AuthenticationError, anthropic.PermissionDeniedError):
        log.exception("Claude API credentials rejected")
        raise HTTPException(503, tr("AI 服务的密钥无效，请检查服务器设置。", "The AI service key is invalid. Check the server settings.")) from None
    except anthropic.RateLimitError:
        raise HTTPException(429, tr("AI 服务繁忙，请稍后再试。", "The AI service is busy. Please try again later.")) from None
    except anthropic.APIConnectionError:
        log.exception("cannot reach AI service")
        raise HTTPException(502, tr("连接 AI 服务失败，请重试。", "Couldn't connect to the AI service. Please try again.")) from None
    except anthropic.APIStatusError as e:
        log.exception("Claude API error type=%s request_id=%s", e.type, e.request_id)
        raise HTTPException(502, tr("AI 服务出错，请稍后再试。", "AI service error. Please try again later.")) from None

    log.info(
        "festival ai mode=%s model=%s stop=%s input=%s output=%s",
        req.mode, message.model, message.stop_reason, message.usage.input_tokens, message.usage.output_tokens,
    )
    if message.stop_reason == "refusal":
        raise HTTPException(422, tr("AI 无法处理这段内容。", "The AI can't process this content."))
    if message.stop_reason != "end_turn":
        raise HTTPException(502, tr("AI 的回答不完整，请重试。", "The AI's answer was incomplete. Please try again."))
    try:
        text = next(b.text for b in message.content if b.type == "text")
        data = json.loads(text)
        out = {k: str(data[k]).strip()[: 120 if k == "name_en" else 3000] for k in FIELDS}
    except (StopIteration, ValueError, KeyError, TypeError):
        log.exception("festival ai returned unexpected output")
        raise HTTPException(502, tr("AI 的回答格式不对，请重试。", "The AI's answer was malformed. Please try again.")) from None
    if req.mode == "polish":
        # 原文为空的栏不让 AI 填
        out = {k: (v if getattr(req, k).strip() else "") for k, v in out.items()}
    elif req.mode == "translate":
        # 只填英文还空着、中文有内容的栏；中文栏不动
        source = {"name_en": req.name, "intro_en": req.intro, "ritual_en": req.ritual}
        out = {k: getattr(req, k) for k in FIELDS} | {
            k: (getattr(req, k).strip() or (out[k] if source[k].strip() else "")) for k in source
        }
    return out


async def fill_english(backend: Backend, body) -> None:
    """保存前补上空着的英文栏（body 为 festivals.FestivalIn，就地修改）"""
    req = FestivalAIRequest(mode="translate", **body.model_dump(include={"name", "religion", *FIELDS}))
    out = await run(backend, req)
    for k in ("name_en", "intro_en", "ritual_en"):
        if not getattr(body, k):
            setattr(body, k, out[k])
