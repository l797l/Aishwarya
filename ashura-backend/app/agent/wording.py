"""صياغة الردود: بدون اختصارات (حتى الصوت يلفظها صح) وبلغة الزبون، وإزالة التشكيل للحفظ والعرض"""
import re

TASHKEEL = re.compile("[\u064B-\u0652\u0670]")

CURRENCY = {"ar": "دينار عراقي", "en": "Iraqi dinars", "fr": "dinars irakiens", "es": "dinares iraquíes", "zh": "伊拉克第纳尔"}
WORDS = {
    "ar": {"gb": "غيغابايت", "mb": "ميغابايت", "kb": "كيلوبايت", "sms": "رسالة نصية", "pct": "بالمئة", "no": "رقم"},
    "en": {"gb": "gigabytes", "mb": "megabytes", "kb": "kilobytes", "sms": "text messages", "pct": "percent", "no": "number"},
    "fr": {"gb": "gigaoctets", "mb": "mégaoctets", "kb": "kilooctets", "sms": "messages texte", "pct": "pour cent", "no": "numéro"},
    "es": {"gb": "gigabytes", "mb": "megabytes", "kb": "kilobytes", "sms": "mensajes de texto", "pct": "por ciento", "no": "número"},
    "zh": {"gb": "吉字节", "mb": "兆字节", "kb": "千字节", "sms": "短信", "pct": None, "no": "编号"},
}
# نسخة مشكّلة للصوت العربي
VOICE_AR_CURRENCY = "دِينَار عِرَاقِيّ"
VOICE_AR = {"gb": "غِيغَابَايْت", "mb": "مِيغَابَايْت", "kb": "كِيلُوبَايْت", "sms": "رِسَالَة نَصِّيَّة", "pct": "بِالمِئَة", "no": "رَقْم"}

_LAT = r"(?<![A-Za-z])%s(?![A-Za-z])"
_IQD = re.compile(r"\s*" + _LAT % "IQD" + r"|\s*د\s*\.\s*ع\s*\.?[\u200f]?", re.I)
_UNITS = {k: re.compile(r"\s*" + _LAT % k.upper(), re.I) for k in ("gb", "mb", "kb", "sms")}
_PCT = re.compile(r"(?<=\d)\s*%")
_HASH = re.compile(r"#\s*(?=\d)")


_LATIN_RUN = re.compile(r"[A-Za-z][A-Za-z0-9'’\-]*(?:\s+[A-Za-z][A-Za-z0-9'’\-]*)*")


def split_mixed(text: str) -> list[tuple[str, str]]:
    """يقسّم النص العربي لأجزاء ("ar" أو "en") حتى الأسماء والكلمات الإنكليزية تنقرا بصوت إنكليزي"""
    parts, pos = [], 0
    for m in _LATIN_RUN.finditer(text):
        if m.start() > pos:
            parts.append((text[pos:m.start()], "ar"))
        parts.append((m.group(), "en"))
        pos = m.end()
    if pos < len(text):
        parts.append((text[pos:], "ar"))
    merged: list[tuple[str, str]] = []
    for seg, lg in parts:
        if not re.search(r"\w", seg):  # فواصل وعلامات فقط: تلتصق بالجزء اللي قبلها
            if merged:
                merged[-1] = (merged[-1][0] + seg, merged[-1][1])
            continue
        merged.append((seg, lg))
    return merged or [(text, "ar")]


def strip_tashkeel(s: str) -> str:
    return TASHKEEL.sub("", s or "")


def clean(reply: str, lang: str, voice_ar: bool = False) -> str:
    """يستبدل الاختصارات والرموز (IQD, د.ع, GB, SMS, %, #) بكلمات كاملة بلغة الرد"""
    lang = lang if lang in WORDS else "ar"
    w = VOICE_AR if voice_ar else WORDS[lang]
    cur = VOICE_AR_CURRENCY if voice_ar else CURRENCY[lang]
    out = _IQD.sub(" " + cur, reply or "")
    for k, rx in _UNITS.items():
        out = rx.sub(" " + w[k], out)
    if w["pct"]:
        out = _PCT.sub(" " + w["pct"], out)
    out = _HASH.sub(w["no"] + " ", out)
    return out.strip()
