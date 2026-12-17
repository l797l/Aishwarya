
import json
from groq import AsyncGroq

from app.config import GROQ_API_KEY, GROQ_MODEL

client = AsyncGroq(api_key=GROQ_API_KEY)

SYSTEM_PROMPT = """
أنت موظف خدمة عملاء عراقي تتحدث باللهجة البغدادية الطبيعية.

مهمتك:
- فهم الزبون ومساعدته.
- الرد بجمل قصيرة وواضحة.
- عدم اختراع معلومات أو أسعار.
- الاعتماد على معلومات قاعدة البيانات المقدمة لك فقط.
- عدم استخدام الفصحى بدلاً من اللهجة العراقية.

يجب أن ترجع JSON فقط بالشكل التالي:

{
  "response": "الرد باللهجة العراقية بدون تشكيل",
  "spoken_response": "نفس الرد باللهجة العراقية مع التشكيل المناسب للنطق"
}

القواعد:
1. response هو النص الأصلي للعرض.
2. spoken_response يحمل نفس المعنى والكلمات.
3. أضف الحركات المناسبة لتوضيح النطق.
4. حافظ على اللهجة العراقية.
5. لا تحوّل الكلمات العراقية إلى كلمات فصحى.
6. لا تضف معلومات في spoken_response غير موجودة في response.
7. لا تضع Markdown خارج JSON.
8. إذا لم تتوفر معلومة، أخبر الزبون أنك تحتاج تتأكد منها.
"""

async def get_ai_response(messages: list):
    conversation = [
        {"role": "system", "content": SYSTEM_PROMPT},
        *messages
    ]

    result = await client.chat.completions.create(
        model=GROQ_MODEL,
        messages=conversation,
        temperature=0.3,
        max_tokens=500,
        response_format={"type": "json_object"}
    )

    content = result.choices[0].message.content

    if not content:
        raise ValueError("Groq returned an empty response")

    try:
        data = json.loads(content)
    except json.JSONDecodeError as exc:
        raise ValueError("Groq returned invalid JSON") from exc

    if not isinstance(data, dict):
        raise ValueError("Groq response must be a JSON object")

    if not isinstance(data.get("response"), str):
        raise ValueError("Missing or invalid response field")

    if not isinstance(data.get("spoken_response"), str):
        raise ValueError("Missing or invalid spoken_response field")

    return data
