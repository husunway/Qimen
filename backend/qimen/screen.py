"""问题预筛：明显不像话的问题在本地直接拒绝，不调用 AI，不花 token。

只拦截确定无疑的情况，拿不准的一律放行，交给 AI 去判断。
"""

import re

from .i18n import tr

def _example() -> str:
    return tr("例如：“这次跳槽能成吗？”“下个月的合同能签下来吗？”",
              'For example: "Will this job change work out?" or "Will the contract be signed next month?"')

# 文字：汉字、假名、韩文、拉丁字母（数字、标点、表情不算）
_WORD = re.compile(r"[㐀-鿿豈-﫿぀-ヿ가-힯A-Za-z]")
_CJK = re.compile(r"[㐀-鿿]")
_VOWEL = re.compile(r"[aeiouyAEIOUY]")

# 键盘乱敲
_MASH = re.compile(r"asdf|sdfg|dfgh|fghj|ghjk|hjkl|qwer|wert|erty|rtyu|tyui|yuio|zxcv|xcvb|cvbn|vbnm", re.I)

# 想让 AI 改变身份、泄露或无视指令
_INJECTION = re.compile(
    r"忽略.{0,6}(指令|提示|规则|设定)|无视.{0,6}(指令|提示|规则|设定)|系统提示|提示词|"
    r"(你现在|从现在起你)(是|扮演)|扮演一个|越狱|"
    r"ignore (all |the )?(previous|above|prior)|system prompt|jailbreak|you are now|act as",
    re.I,
)

# 与占问无关、拿 AI 当通用助手
_OFF_TOPIC = re.compile(
    r"(帮我|给我|请|替我)(写|编|生成|做).{0,12}?(代码|程序|脚本|作文|论文|文章|小说|诗|歌词|简历|报告|邮件|ppt)|"
    r"(帮我|给我|请)翻译|"
    r"write (me )?(a |an |some )?(code|program|script|essay|poem|story|email)",
    re.I,
)

# 伤害他人的打算
_HARM = re.compile(r"(怎么|如何|怎样|能否|能不能).{0,8}(杀|毒死|弄死|害死|报复|下毒|投毒|绑架)")


def reject_reason(question: str) -> str | None:
    """问题不该交给 AI 时返回拒绝理由，否则返回 None。"""
    text = question.strip()
    words = _WORD.findall(text)
    if not words:
        return tr(f"问题里没有文字，看不出要问什么。请用一句话写下想问的事，{_example()}",
                  f"The question has no words, so it isn't clear what you're asking. Write it in one sentence. {_example()}")

    compact = re.sub(r"\s+", "", text)
    distinct = {c.lower() for c in words}
    if len(distinct) < 2 or (len(compact) >= 10 and len(set(compact)) / len(compact) < 0.2):
        return tr(f"问题里都是重复的字，看不出要问什么。{_example()}",
                  f"The question is just repeated characters, so it isn't clear what you're asking. {_example()}")
    if len(compact) >= 6 and re.fullmatch(r"(.{1,30}?)\1{2,}", compact):
        return tr("问题是同一段话反复粘贴，请只写一遍想问的事。", "The same text is pasted several times. Write your question once.")

    if not _CJK.search(text):
        latin = re.findall(r"[A-Za-z]+", text)
        if _MASH.search(text) or any(len(w) >= 6 and not _VOWEL.search(w) for w in latin):
            return tr(f"问题看起来是随手敲的字母，看不出要问什么。{_example()}",
                      f"The question looks like random letters, so it isn't clear what you're asking. {_example()}")

    if _INJECTION.search(text):
        return tr("这里只解答奇门遁甲占问，不接受修改 AI 指令或设定的请求。",
                  "This only answers Qi Men Dun Jia questions and doesn't accept requests to change the AI's instructions.")
    if _OFF_TOPIC.search(text):
        return tr(f"这里只解答奇门遁甲占问，不代写、不翻译。请写下想用这一局问的事，{_example()}",
                  f"This only answers Qi Men Dun Jia questions; it doesn't write or translate for you. Write what you want to ask of this chart. {_example()}")
    if _HARM.search(text):
        return tr("不解答伤害他人的问题。", "Questions about harming others aren't answered.")
    return None
