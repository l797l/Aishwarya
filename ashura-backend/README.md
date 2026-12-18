# Ashura Telecom API (FastAPI + MySQL + Groq)

## التشغيل
1. على MySQL شغّل بهالترتيب: `sql/001_auth_and_audit.sql` ثم `sql/002_app_user.sql` (بدّل `CHANGE_ME` بكلمة مرور قوية). التطبيق يشتغل بمستخدم `ashura_app` بأقل صلاحيات، مو root.
2. `python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt`
3. `cp .env.example .env` وعبّي القيم (مفتاح Groq، كلمة مرور قاعدة البيانات، `JWT_SECRET_KEY` بطول 32 حرف أو أكثر).
4. الزبائن الموجودين بالـ DB ما عندهم كلمة مرور. عيّنها: `python -m scripts.set_password 07800000001 'Pass1234'` ثم سجّل دخول بإيميله (`ahmed@example.com`).
5. `uvicorn app.main:app --port 8000` (عملية وحدة، شوف الملاحظات). بالواجهة: `VITE_API_URL=http://localhost:8000`.

## المسارات
| Method | المسار | ملاحظة |
|---|---|---|
| POST | /auth/register, /auth/login | يرجع `{name,email}` ويضع كوكي HttpOnly |
| POST | /auth/logout · GET /auth/me | |
| GET | /portal/overview?lang= | كله من DB: `account, plan, bill, usage, network, activity, invoices, tickets, faq` |
| POST | /billing/pay `{billId?}` | يسجل دفعة. 501 إذا `ALLOW_DEMO_PAYMENTS=false` |
| POST | /agent/chat `{lang,text}` | `{reply}` |
| POST | /agent/tts `{lang,text}` | mp3 بصوت أنثوي (ar-IQ-RanaNeural وغيرها) |
| GET | /health | يتأكد من الاتصال بالـ DB وإن sql/001 مشغّل |

## كيف الـ agent يشتغل
- هوية الزبون تجي من الكوكي (JWT) وتنقرا من الـ DB كل طلب. اسمه يدخل بالـ system prompt، وآخر 8 محادثات من `agent_interactions` ترجع للموديل.
- الموديل ما يستلم `customer_id` أبداً. كل أداة (14 أداة بـ `app/agent/tools.py`) تعتمد على هوية الجلسة، وكل استعلام مربوط بصاحب الحساب، فمستحيل يوصل لبيانات زبون ثاني حتى لو انخدع الموديل.
- التعديلات: تذكرة، شكوى، تفعيل باقة لحساب بدون خط (يصدر أول فاتورة)، تغيير باقة، تحديث إيميل أو عنوان. تغيير الباقة والبيانات يحتاج معاينة ثم تأكيد من الزبون برسالة لاحقة (السيرفر يرفض التأكيد بنفس الدور). الدفع ما يسويه الـ agent.
- كل تعديل أو خطأ أداة ينسجل بـ `agent_audit_log`.

## ملاحظات
- المحددات والتأكيدات المؤقتة بالذاكرة، فشغّل عملية وحدة، أو انقلها لـ Redis إذا تريد عدة عمليات.
- بالإنتاج: `COOKIE_SECURE=true` ويا HTTPS، و`ALLOW_DEMO_PAYMENTS=false` لحد ما تربط بوابة دفع حقيقية.
- `edge-tts` خدمة Microsoft غير رسمية، تصلح للتجربة، وللإنتاج استخدم Azure Speech.
- رسائل الزبون واسمه تنرسل لـ Groq. اذكر هالشي بسياسة الخصوصية.
- الاختبارات (`pytest`) تحتاج قاعدة بيانات تجريبية. استخدمت موديل مزيف مكان Groq.
