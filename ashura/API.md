# عقد الـ API (JSON بصيغة camelCase، مع cookie)

| Method | المسار | الطلب | الرد |
|---|---|---|---|
| POST | /auth/login, /auth/register | بيانات النموذج | `{ name, email }` |
| POST | /auth/logout | `{}` | 204 |
| GET | /portal/overview?lang=ar | | `{ account, plan, bill, internet, devices, activity, invoices, faq }` بنفس شكل `src/services/mock.js` |
| POST | /internet/speed-test | `{}` | `{ down, up, ping }` |
| POST | /billing/pay, /router/restart | `{}` | 204 |
| POST | /agent/chat | `{ lang, text, sessionId }` | `{ reply, audioUrl? }` |
| POST | /agent/tts | `{ lang, text }` | ملف صوت (audio/mpeg) |

`lang` في chat: ar, en, fr, es, zh. وفي tts: ar-IQ, en-US, fr-FR, es-ES, zh-CN.

```csharp
public record ChatRequest(string Lang, string Text, string SessionId);
public record ChatResponse(string Reply, string? AudioUrl);
```
