"""管理页的 AI 助手：为宗教节日起草简介和仪轨（预填），或校对管理员写的文字（只改错字、语法、标点）。

用与 AI 分析相同的模型配置（analysis.make_backend）。返回的只是草稿，管理员检查后自己保存。
"""

import asyncio
import json
import logging
from typing import Annotated, Literal

import anthropic
from fastapi import HTTPException
from pydantic import BaseModel, StringConstraints

from .analysis import Backend
from .i18n import is_en, tr

log = logging.getLogger(__name__)

TIMEOUT_SECONDS = 120

Mode = Literal["draft", "polish"]


class FestivalAIRequest(BaseModel):
    mode: Mode
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=40)]
    religion: Literal["buddhist", "taoist", "confucian", "other"]
    dates: Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)] = ""  # 农历日期，如“四月初八”
    intro: Annotated[str, StringConstraints(max_length=3000)] = ""
    ritual: Annotated[str, StringConstraints(max_length=3000)] = ""


RELIGION_ZH = {"buddhist": "佛教", "taoist": "道教", "confucian": "儒家", "other": "其他宗教或民间信仰"}

SCHEMA = {
    "type": "object",
    "properties": {"intro": {"type": "string"}, "ritual": {"type": "string"}},
    "required": ["intro", "ritual"],
    "additionalProperties": False,
}

SYSTEM = """你是熟悉佛教、道教、儒家与中国民间信仰的编辑，为一个农历万年历网站撰写和校对宗教节日资料。资料由网站管理员审阅后发布，读者是一般大众。

写作原则：
- 准确第一。只写有普遍共识的内容；对有不同说法的（如诞辰日期、由来），写明“一说”或并列各说；不确定的细节宁可不写，不要编造经典名称、典故、人物或年代。
- 语气平实、中立、尊重，不宣扬灵验，不作“必得福报”之类的承诺，不贬低任何宗教。
- 不用 Markdown（不要标题、粗体、列表符号）；分点时每点单独一行即可。"""

DRAFT = """请为下面这个节日起草“简介”和“仪轨”两段文字。

节日：{name}
宗教：{religion}
农历日期：{dates}

- 简介：这个节日纪念谁或什么、由来与意义，约 100～220 字。
- 仪轨：信众当天常见的做法，如上香、供养、诵经（写出常诵的经名，仅限确有共识的）、持斋、礼拜、法会、民俗活动等，约 80～200 字，可每项一行。
{existing}{language}"""

POLISH = """请校对下面两段节日资料（节日：{name}，{religion}）。

只改：错别字、语法错误、标点符号、明显不通顺的句子。不要改动意思，不要增删内容，不要改写风格，不要换语言，保留原有的分行。没有问题的段落原样返回；原文为空的段落返回空字符串。

简介：
<<<
{intro}
>>>

仪轨：
<<<
{ritual}
>>>"""


def build_prompt(req: FestivalAIRequest) -> str:
    religion = RELIGION_ZH[req.religion]
    if req.mode == "polish":
        return POLISH.format(name=req.name, religion=religion, intro=req.intro.strip(), ritual=req.ritual.strip())
    existing = ""
    if req.intro.strip() or req.ritual.strip():
        existing = f"\n管理员已写了一些内容，请以此为基础补充完善，保留其中正确的说法：\n简介：{req.intro.strip() or '（空）'}\n仪轨：{req.ritual.strip() or '（空）'}\n"
    language = (
        "\n用英文写（节日名、神佛名第一次出现时附中文），面向英语读者。"
        if is_en()
        else "\n用简体中文写。"
    )
    return DRAFT.format(name=req.name, religion=religion, dates=req.dates or "（未提供）", existing=existing, language=language)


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
        out = {"intro": str(data["intro"]).strip()[:3000], "ritual": str(data["ritual"]).strip()[:3000]}
    except (StopIteration, ValueError, KeyError, TypeError):
        log.exception("festival ai returned unexpected output")
        raise HTTPException(502, tr("AI 的回答格式不对，请重试。", "The AI's answer was malformed. Please try again.")) from None
    if req.mode == "polish":
        # 原文为空的栏不让 AI 填
        out = {k: (v if getattr(req, k).strip() else "") for k, v in out.items()}
    return out
