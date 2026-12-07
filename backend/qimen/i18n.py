"""中英文：前端把所选语言写在 cookie qimen-lang 里，每个请求据此用中文或英文回错误信息和化解说明。

用纯 ASGI 中间件设置 ContextVar，流式响应和线程池里的同步接口都能读到。
"""

from contextvars import ContextVar
from http.cookies import SimpleCookie

LANG: ContextVar[str] = ContextVar("lang", default="zh")


def tr(zh: str, en: str) -> str:
    return en if LANG.get() == "en" else zh


def is_en() -> bool:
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
            return "en" if morsel and morsel.value == "en" else "zh"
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
