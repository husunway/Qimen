"""三种语言：中文（zh）、中英对照（bi）、英文（en）。前端把所选语言写在 cookie qimen-lang 里，
每个请求据此回错误信息、化解说明和 AI 分析。

中英对照：短的并排「中文 English」，长句中文一行、英文一行，与前端 lib/i18n.ts 的 both 相同。
英文：英文句子里的中文术语换成英文（见 english.py）。

用纯 ASGI 中间件设置 ContextVar，流式响应和线程池里的同步接口都能读到。
"""

import re
from contextvars import ContextVar
from http.cookies import SimpleCookie

from .english import to_english

LANGS = ("zh", "bi", "en")
LANG: ContextVar[str] = ContextVar("lang", default="zh")


def both(zh: str, en: str) -> str:
    e = en.strip()
    if not e or zh == en:
        return zh
    if not zh.strip():
        return en
    long = len(zh) > 14 or bool(re.search(r"[。；！？]", zh[:-1]))
    if long:
        return f"{zh}\n{en.lstrip()}"
    z = re.sub(r"[：:]\s*$", "", zh)
    colon = ":" if re.search(r"[:：]\s*$", zh) and not e.endswith(":") else ""
    return f"{z} {e}{colon}{' ' if en[-1:].isspace() else ''}"


def tr(zh: str, en: str) -> str:
    lang = LANG.get()
    if lang == "en":
        return to_english(en)
    if lang == "bi":
        return both(zh, en)
    return zh


def is_en() -> bool:
    """有英文（对照或英文）"""
    return LANG.get() != "zh"


def en_only() -> bool:
    """纯英文：不出现汉字"""
    return LANG.get() == "en"


def _from_scope(scope) -> str:
    for name, value in scope.get("headers", []):
        if name == b"cookie":
            cookie = SimpleCookie()
            try:
                cookie.load(value.decode("latin-1"))
            except Exception:
                return "zh"
            morsel = cookie.get("qimen-lang")
            return morsel.value if morsel and morsel.value in LANGS else "zh"
    return "zh"


class LangMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        token = LANG.set(_from_scope(scope))
        try:
            await self.app(scope, receive, send)
        finally:
            LANG.reset(token)
