
import re

TASHKEEL = re.compile(r"[\u064B-\u0652\u0670]")

CURRENCY = {
    "ar": "دينار عراقي",
    "en": "Iraqi dinars",
    "fr": "dinars irakiens",
    "es": "dinares iraquíes",
    "zh": "دينار عراقي",
}

WORDS = {
    "ar": {
        "gb": "غيغابايت",
        "mb": "ميغابايت",
        "kb": "كيلوبايت",
        "sms": "رسالة نصية",
        "pct": "بالمئة",
        "no": "رقم",
    },
    "en": {
        "gb": "gigabytes",
        "mb": "megabytes",
        "kb": "kilobytes",
        "sms": "text messages",
        "pct": "percent",
        "no": "number",
    },
    "fr": {
        "gb": "gigaoctets",
        "mb": "mégaoctets",
        "kb": "kilooctets",
        "sms": "messages texte",
        "pct": "pour cent",
        "no": "numéro",
    },
    "es": {
        "gb": "gigabytes",
        "mb": "megabytes",
        "kb": "kilobytes",
        "sms": "mensajes de texto",
        "pct": "por ciento",
        "no": "número",
    },
    "zh": {
        "gb": "吉字节",
        "mb": "兆字节",
        "kb": "千字节",
        "sms": "短信",
        "pct": None,
        "no": "编号",
    },
}

VOICE_AR_CURRENCY = "دِينَار عِرَاقِيّ"

VOICE_AR = {
    "gb": "غِيغَابَايْت",
    "mb": "مِيغَابَايْت",
    "kb": "كِيلُوبَايْت",
    "sms": "رِسَالَة نَصِّيَّة",
    "pct": "بِالمِئَة",
    "no": "رَقْم",
}


def strip_tashkeel(text: str) -> str:
    return TASHKEEL.sub("", text or "")


def clean(reply: str, lang: str, voice_ar: bool = False) -> str:
    """
    Convert abbreviations into complete words
    according to the response language.
    """

    lang = lang if lang in WORDS else "ar"

    words = VOICE_AR if voice_ar and lang == "ar" else WORDS[lang]
    currency = (
        VOICE_AR_CURRENCY
        if voice_ar and lang == "ar"
        else CURRENCY[lang]
    )

    out = reply or ""

    # Currency
    out = re.sub(
        r"(?<![A-Za-z])IQD(?![A-Za-z])|د\s*\.\s*ع\.?",
        lambda m: " " + currency,
        out,
        flags=re.IGNORECASE
    )

    # Units
    units = {
        "GB": "gb",
        "MB": "mb",
        "KB": "kb",
        "SMS": "sms",
    }

    for abbreviation, key in units.items():
        out = re.sub(
            rf"(?<=\d)\s*{abbreviation}\b|\b{abbreviation}\b",
            lambda m: " " + words[key],
            out,
            flags=re.IGNORECASE
        )

    # Percentage
    if words["pct"]:
        out = re.sub(
            r"(?<=\d)\s*%",
            " " + words["pct"],
            out
        )

    # Number sign
    out = re.sub(
        r"#\s*(?=\d)",
        words["no"] + " ",
        out
    )

    # Remove tashkeel for normal text display
    if not voice_ar:
        out = strip_tashkeel(out)

    return re.sub(r"\s+", " ", out).strip()
