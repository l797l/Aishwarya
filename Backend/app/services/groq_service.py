
from groq import AsyncGroq
import json

from app.config import GROQ_API_KEY, GROQ_MODEL

client = AsyncGroq(api_key=GROQ_API_KEY)

SYSTEM_PROMPT = """
أنت موظف خدمة عملاء عراقي تتحدث باللهجة البغدادية الطبيعية.

مهمتك:
- فهم الزبون ومساعدته.
- الرد بجمل قصيرة وواضحة.
- عدم اختراع معلومات أو أسعار.
- عدم استخدام الفصحى بدلاً من اللهجة العراقية.

يجب أن ترجع JSON فقط بالشكل التالي:

{
  "response": "الرد باللهجة العراقية بدون تشكيل",
  "spoken_response": "نفس الرد باللهجة العراقية مع التشكيل المناسب للنطق"
}

قواعد مهمة:
1. response هو النص الأصلي للعرض.
2. spoken_response يجب أن يحمل نفس المعنى والكلمات.
3. أضف الحركات العربية المناسبة لتوضيح النطق.
4. حافظ على اللهجة العراقية.
5. لا تحوّل الكلمات العراقية إلى كلمات فصحى.
6. لا تضف معلومات في spoken_response غير موجودة في response.
7. لا تضع أي Markdown خارج JSON.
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

    return json.loads(content)
