from app.agent import wording as w


def test_no_abbreviations_per_language():
    assert w.clean("المبلغ 25000 IQD", "ar") == "المبلغ 25000 دينار عراقي"
    assert w.clean("25,000 د.ع.", "ar") == "25,000 دينار عراقي"
    assert w.clean("Plus 30GB و 500 SMS", "ar") == "Plus 30 غيغابايت و 500 رسالة نصية"
    assert w.clean("El total es 25000 IQD", "es") == "El total es 25000 dinares iraquíes"
    assert w.clean("Ticket #5 uses 85%", "en") == "Ticket number 5 uses 85 percent"
    assert w.clean("2 Mbps", "en") == "2 Mbps"  # ما نلمس كلمات أطول


def test_voice_is_vowelled_and_strip_works():
    v = w.clean("25000 IQD", "ar", voice_ar=True)
    assert "دِينَار" in v and w.strip_tashkeel(v) == "25000 دينار عراقي"


def test_mixed_arabic_english_split():
    parts = w.split_mixed("أهلاً Ali Abdulmahdi، هل تحتاج مساعدة؟")
    assert parts == [("أهلاً ", "ar"), ("Ali Abdulmahdi", "en"), ("، هل تحتاج مساعدة؟", "ar")]
    assert w.split_mixed("مرحبا بك") == [("مرحبا بك", "ar")]
