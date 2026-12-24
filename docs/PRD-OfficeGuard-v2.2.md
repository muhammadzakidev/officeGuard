# PRD — OfficeGuard v2.2

## Payment Leak Protection for Sales Teams

**Product Requirements Document — v2.2 — 2026-12-20**
**Owner:** Muhammad Zaki
**Status:** ✅ **APPROVED — Muhammad, 2026-12-20.** Phase 1 shuru.

---

## Change log

| Version | Tareekh | Tabdeeli |
|---|---|---|
| v2.0 | 2026-12-20 | Pehla PRD |
| v2.1 | 2026-12-20 | **Alert channel = Email (Gmail SMTP, free).** WhatsApp future version mein. Card masking, Prevention Mode, clipboard, HMAC hashing, Vercel limits aur Super Admin rule ke gaps saaf kiye. |
| v2.2 | 2026-12-20 | **Infra tay:** worker chhote VPS par, queue Postgres mein (pg-boss), OCR = Tesseract (self-hosted, free), storage = **Cloudflare R2**. **Screenshot sirf trigger par** (OCR kharcha aur masking ka takraao hal). Gmail sirf apne office/pilot tak; bechne se pehle transactional email **lazmi**. Monthly kharcha section add. |
| v2.2c | 2026-12-21 | Storage: Cloudflare R2 ki jagah **Supabase Storage** (free tier 1GB, card nahi maangta). |
| v2.2b | 2026-12-20 | Official accounts: "Other" type, unlimited accounts, number badalne ka flow (deactivate, delete nahi), whitelist change par re-auth + saaray admins ko email. |
| v2.2a | 2026-12-20 | Retention 30 din, default mode Silent, Checker naam "OfficeGuard Verify", nakli checker link ka khatra. Saaray open decisions band. |

---

## 1. Product ek line mein

**OfficeGuard sales team mein payment chori rokta hai.**

Baqi employee-monitoring software batata hai ke employee ne din bhar kya kiya. OfficeGuard batata hai ke **company ka paisa kahan leak ho raha hai.**

### Problem

Chhoti sales, dispatch aur call-center offices mein agent customer se WhatsApp par deal karta hai. Kuch agents customer ko company ke official bank account ki bajaye apna ya kisi aur ka account bhej dete hain. Payment company ko milti hi nahi, aur owner ko pata bhi nahi chalta.

### Solution

- Har agent laptop par OfficeGuard agent
- Company ke official accounts system mein whitelist
- Koi ajnabi account number, IBAN, JazzCash, Easypaisa ya Raast number screen ya chat mein aaye to foran **RED ALERT**
- Customer khud check kar sakay ke jo account usay diya gaya hai, wo company ka hai ya nahi
- Har alert ke saath saboot: screenshot, waqt, laptop, aur Evidence Pack PDF

### Users

1. **Super Admin — sirf Muhammad:** platform owner. Companies aur plans banata hai.
2. **Company Admin — customer company ka owner/manager:** sirf apni company ke laptops, alerts, official accounts aur reports dekhta hai.
3. **Customer:** sirf public Customer Checker page use karta hai. Us ka koi account nahi hota.
4. **Agents:** system ke user nahi hain. Un ke laptops par agent chalta hai.

### Product kya NAHI hai

- Ye aam aadmi ke bank account ya card ki hifazat nahi karta. Bahir ka banda carding karay to wo bank ka fraud system rokta hai, OfficeGuard nahi.
- Ye time-tracking ya productivity-score software nahi hai.
- **Keystroke logging v1/v2 mein nahi hai.** Agent koi keyboard hook nahi lagayega (dekhein 3.3).
- Ye sirf un laptops par kaam karega jahan company ne khud agent lagaya ho.

### Success criteria

- Ajnabi account number nazar aanay ke 1 minute ke andar owner ko **email** alert milay
- Alert khulne par 10 second mein samajh aa jaye ke kya hua, kis laptop par, kis waqt
- Customer Checker par ghalat account daalne se saaf jawab milay: ye company ka account nahi hai
- Koi company doosri company ka data kisi surat na dekh sakay
- Setup ek laptop par 10 minute se zyada na lagay

---

## 2. Tech stack — FINAL

| Layer | Technology |
|---|---|
| Frontend + Backend | **Next.js App Router + TypeScript strict mode** |
| UI components | **shadcn/ui** |
| Styling | **Tailwind CSS** |
| Icons | **React Icons** |
| Database | **PostgreSQL** (Neon) |
| ORM | **Prisma** — parameterized queries, raw SQL string jod kar kabhi nahi |
| Validation | **Zod** — har API input schema se validate hoga |
| Auth | Credentials login, hashed password, short-lived access token + rotating refresh token |
| Screenshot / PDF storage | **Supabase Storage** (free tier, card nahi maangta). Do private buckets (`public: false`): `quarantine` (unmasked) aur `evidence` (masked screenshots + PDFs, 30 din retention). Public access band. Agent **seedha Supabase par signed upload URL** se upload karega (Vercel body limit ki wajah se). Dashboard sirf 5 minute ke signed GET URL se dekhega |
| OCR | **Tesseract (self-hosted, free)** worker server par. Account/card/CNIC/OTP pattern detection aur masking. Request ke andar nahi, sirf worker mein |
| Queue | **pg-boss — Neon Postgres ke andar queue.** Alag Redis/queue service nahi, alag kharcha nahi. Retry aur dead-letter ke saath |
| Worker | **Chhota Linux VPS (Hetzner ya barabar, ~2 vCPU / 4GB RAM)**, Docker container mein Node worker + Tesseract. Kaam: OCR, masking, detection, alert email, Evidence Pack PDF. Sirf outbound rabta (Neon, R2, SMTP) — koi public port nahi, SSH sirf key se |
| **Alert email** | **Phase 1–3: Gmail SMTP (Nodemailer) + Google App Password — free**, sirf apne office aur pilot ke liye. **Phase 4 (bechne se pehle): transactional email service lazmi** (dekhein 3.6). Credentials sirf `.env` mein |
| Laptop agent | Python 3 → single Windows `.exe` |
| Deployment | Vercel (dashboard + API), Neon (PostgreSQL) |
| Scheduled jobs | Vercel Cron — daily report, retention cleanup, token cleanup, Slack/Zoom sync (cron sirf job queue mein daalta hai, bhaari kaam worker karta hai) |

### Monthly kharcha (andaza, Phase 1)

| Cheez | Kharcha |
|---|---|
| Vercel (dashboard + API) | Hobby free se shuru; bechne par Pro |
| Neon Postgres (data + queue) | Free tier se shuru |
| Supabase Storage | Free tier (1GB) se shuru |
| Worker VPS | **~$4–6 / mahina** — wahid lazmi kharcha |
| Tesseract OCR | Free |
| Gmail SMTP | Free |

Asal qeemat signup ke din check hogi. Koi paid service Muhammad ki manzoori ke baghair nahi li jayegi.

### Version policy — sab latest stable

- Build shuru karte waqt har package ka **latest stable version** npm se verify karke lagaya jayega. Canary/beta nahi.
- 2026-12-20 ke qareeb latest stable line: **Next.js 16.5.x, React 19.3.x, Tailwind CSS 4.3.x**. Install ke din jo latest stable patch ho, wahi lock hoga.
- TypeScript strict mode lazmi hai. `any` sirf wahan jahan wajah likhi ho.
- `package-lock.json` commit hoga. Versions andhay dhund `^` par nahi chhodein ge ke kal khud badal jayein.
- Har mahinay dependency update check hoga. Security patch aaye to pehle test, phir deploy — aur version change ka faisla Muhammad ka hoga, khud se nahi.

### UI style

- **Zoho CRM jaisa saaf CRM layout:** left sidebar, top bar, search, cards, saaf tables, filters.
- Theme OfficeGuard ki approved pehchan par: dark control-room, emerald accent, alerts ke liye laal.
- Pages: Overview, Laptops, Alerts, Screenshots, Evidence Packs, Official Accounts, Customer Checker, Chats, Audit Log, Settings.
- Mobile par alert page sab se pehle theek dikhay — owner aksar **email ke link se mobile par** alert kholega.

### 2.1 Screenshot aur OCR policy — sirf trigger par

Hisaab: 15 laptop × har minute 1 screenshot × 10 ghante = **9,000 screenshot roz**. Sab par OCR = slow system aur kharcha. Is liye:

**Screenshot sirf tab liya jayega jab koi trigger active ho:**

1. **Chat app active** — WhatsApp (desktop ya web.whatsapp.com), Telegram, Slack, Zoom, Messenger, aur settings mein di gayi list
2. **Payment/bank app ya site active** — burst mode, har 5 second
3. **Clipboard par number pattern** — account/IBAN/wallet/phone jaisa number copy hua
4. **Laptop watchlist par** — har interval par screenshot, chahe koi bhi app ho

**Trigger ke baghair screenshot liya hi nahi jayega.** Sirf event (app ka naam, window title, waqt, idle) record hoga.

**Fayday:** jo screenshot liya, us par OCR aur masking **hamesha** chalegi — koi unmasked screenshot permanent storage mein nahi. OCR load andazan 9,000 se ghat kar sirf chat/payment waqt tak aayega. Privacy behtar, storage kam.

**Had (saaf daawa):** agar agent kisi aisi app mein number dikhaye jo trigger list mein nahi (masalan Notepad) aur laptop watchlist par na ho, to wo screenshot se nahi pakda jayega. Owner trigger list settings se barha sakta hai ya laptop ko watchlist par daal sakta hai.

**Worker load ki hifazat:** queue mein payment/clipboard/watchlist jobs ki priority chat-interval jobs se oonchi. Queue bahut lambi ho jaye to Super Admin ko warning.

---

## 3. Signature features — yehi product ki pehchan hai

### 3.1 Unknown Account Alert ⭐

- Company Admin apne official accounts dalega: bank account, IBAN, JazzCash, Easypaisa, Raast. America wali companies ke liye Zelle, CashApp, Venmo. **Koi aur qisam ho to "Other" type** — admin apna label likhega (masalan "SadaPay", "NayaPay", "Doosra bank"). Har account ke saath: label, type, bank/wallet ka naam (optional), aur number.
- Accounts ki ginti ki koi had nahi — company jitne chahe official accounts rakh sakti hai.
- Matching type par nahi, **normalized number** par hogi (spaces, dashes, `+92`/`0` prefix hata kar). Is liye "Other" type ka number bhi utna hi pakka match hoga.
- **Number badalna:** admin naya number add karega aur purana **deactivate** karega. Purana number delete nahi hoga (sirf inactive), taake purane alerts aur Evidence Packs ka hawala saheeh rahe. Inactive number par alert dobara aane lagega. Admin chahe to purane number ke liye "is tareekh tak valid" rakh sakta hai.
- **Whitelist badalna high-risk kaam hai** — koi chor admin ya chori hua password apna number add kar de to alerts band ho jayein ge. Is liye:
  - Add/deactivate se pehle admin ko apna password dobara daalna hoga (re-auth)
  - Har tabdeeli par company ke **saaray admins ko email**: kis ne, kab, kaunsa label, aakhri 4 digits
  - Har tabdeeli audit log mein (delete nahi ho sakta)
  - Naya number add hotay hi pichhle 24 ghante ke us number ke alerts "whitelist hua" tag ke saath dikhein ge, chhupein ge nahi
- System screenshot OCR aur connected Slack/Zoom chats mein account-number patterns dhoondta hai.
- Number whitelist se match ho to theek. Match na ho to **RED ALERT** + us lamhay ke screenshots + Evidence Pack auto-generate.
- Har alert mein confidence hoga: pakka number hai ya shak hai. OCR ghalat parh sakta hai, is liye asal (masked) screenshot hamesha alert ke saath rahega taake insaan khud verify karay.
- Owner kisi alert ko "ye theek hai" mark karay to wo number whitelist mein add honay ki peshkash hogi, taake jhoota alert dobara na aaye.

### 3.2 Customer Checker ⭐ — sab se different feature

- Har company ka ek public link hoga, masalan: `officeguard.app/check/company-name`
- Customer wo account number daale jo usay agent ne diya hai. Jawab sirf itna: **"Ye is company ka official account hai"** ya **"Ye is company ka official account NAHI hai. Payment na karein, company se rabta karein."**
- Checker page kabhi company ke asal account numbers ki list nahi dikhayegi.
- Checker par daala gaya poora number save nahi hoga. Sirf **HMAC hash** aur aakhri 4 digits log honge, taake ghalat number baar baar check honay ka pattern dikh sakay.
- Checker par rate limiting hogi taake koi hazaron number try karke asal number na dhoond sakay.
- **Nakli checker ka khatra:** chor agent customer ko apna banaya hua jaali "checker" link bhej sakta hai jo har number ko "official" keh de. Is liye checker link **sirf company ke official zariye** se customer tak jaye: invoice, website, official WhatsApp Business profile, ya receipt. Page par saaf likha hoga: *"Ye page sirf `<main-domain>` par hai. Kisi aur link par bharosa na karein."* Agent ke bheje hue checker link par bharosa na karne ki hidayat bhi company ki terms aur setup guide mein hogi.

### 3.3 Prevention Mode

Har company do mode mein se ek chunay gi:

- **Silent Mode:** agent ko kuch nazar nahi aata, owner ko alert jata hai. Pakadne ke liye.
- **Prevention Mode:** ajnabi account number **clipboard mein copy/paste hotay hi** agent ko warning aati hai ke ye number company ka nahi hai, aur waqia log ho jata hai. Rokne ke liye.
- **Had (v2.1):** agent keyboard hook nahi lagata, is liye haath se *type* kiya gaya number foran nahi pakda jayega — wo agle screenshot ki OCR se pakda jayega aur alert jayega.
- Note: agent number haath se likh kar ya photo bhej kar phir bhi koshish kar sakta hai. Is liye Prevention Mode ke saath bhi alert aur screenshot lazmi rahega. Daawa sirf itna hoga jitna system asal mein kar sakta hai.

### 3.4 Customer Leak Alert

- System ek akela screenshot nahi, **pattern** dekhega: customer ka number copy hua (clipboard event), phir WhatsApp khula, phir account number bheja gaya.
- Aisi sequence par alag alert: "Customer data bahir le janay ka shak."

### 3.5 Card, OTP aur CNIC Masking

- Screen par card number, OTP code ya CNIC number nazar aaye to system usay **poora save nahi karega.**
- Screenshot mein wo hissa blur hoga. Alert mein sirf itna likha hoga: "Card number use hua, aakhri 4 digits: 1234."
- **Kaise:** screenshot pehle Supabase ke `quarantine` bucket mein aata hai jahan sirf worker ki rasai hai. Worker OCR karke card/OTP/CNIC hissay blur karta hai, masked image `evidence` bucket mein rakhta hai, aur asal image **foran delete** karta hai. Processing fail ho to retry; phir bhi fail ho to asal image delete aur sirf event record. Daily cron cleanup 1 din se purani quarantine files bhi mita deta hai — doosri deewar.
- Har liya gaya screenshot OCR se guzarta hai (dekhein 2.1), is liye koi screenshot bina masking ke permanent storage mein nahi jata.
- Clipboard text agent par hi mask hota hai — poora card/CNIC/OTP server ko nahi jata.
- Wajah: agar logon ke card number hamare server par jama ho jayein aur server hack ho jaye, to zimmedari hamari hogi. Ye data rakhna hi nahi hai.

### 3.6 Email Alert + Replay

- Red alert aate hi owner ko **email (Gmail SMTP se)**: subject mein "🔴 RED ALERT", laptop ka naam, waqt, aur dashboard ka link.
- **Email mein na screenshot attach hoga, na poora account number** — sirf aakhri 4 digits aur link. Saboot sirf login ke baad dashboard par.
- Alert khulne par us lamhay ke screenshots sequence mein dikhein, account number par laal nishan ho.
- Owner ek tap par Evidence Pack bana sakay ya alert ko "theek hai" mark kar sakay.
- Email limit ka khayal: Gmail ki roz ki sending limit hai, is liye dedupe (4.5) aur ek hi waqiay ke alerts ka group email hoga. Limit qareeb ho to Super Admin ko warning.
- **Gmail ki had — saaf faisla:** Gmail SMTP sirf apne office aur pilot testing ke liye. Bahir ki companies ke alerts ek Gmail account se bhejna = roz ki limit, spam folder, aur account band honay ka khatra. Is liye **pehli paying company se pehle transactional email service (Resend, Amazon SES ya barabar) lazmi** — apne domain se, SPF/DKIM/DMARC ke saath. Ye Phase 4 ka release blocker hai. Email bhejne ka code ek `EmailProvider` interface ke peechay hoga taake Gmail se transactional par switch sirf config badalna ho.
- **Future (is PRD ka hissa nahi):** WhatsApp alerts. Banane se pehle PRD update hoga.

### 3.7 Evidence Pack

- Ek click par PDF: company, laptop, agent label, tareekh/waqt, timeline, screenshots, detected number (masked jahan zaroori ho), chat hawala.
- PDF private storage mein, sirf signed short-lived link se download.
- Har Evidence Pack download audit log mein likha jayega: kis ne, kab download kiya.

### 3.8 Risk Score aur Daily Report

- Har laptop ka roz ka ek saada risk score: ajnabi account, customer data copy, payment site, watchlist activity.
- Roz shaam owner ko **email par** 3 line ki report: aaj kitne alert, kis laptop par sab se zyada shak, koi action chahiye ya nahi.
- 100 graph nahi. Ek number, teen linein.

### 3.9 Watchlist Mode

- Shak walay laptop par screenshot interval kam, chat apps par khaas nazar, har detection par foran alert.
- Watchlist par laptop ke **har** app ke screenshot liye jayenge (trigger ki shart nahi) — is liye watchlist ka kharcha zyada hai, sirf shak walay laptops ke liye.

---

## 4. Core features

### 4.1 Multi-tenant companies aur plans

- Har customer company ka alag account, alag data. Har tenant table mein `company_id` lazmi.
- Plan per-device hoga: masalan 10 devices wala plan, 11th laptop server reject kar dega. Button chhupana kaafi nahi, enforcement server-side hogi.
- Laptop remove ho to slot khali. Plan expire ho to access band, data retention policy ke mutabiq.
- Company account Super Admin banayega, plan/payment ke baad. Khud-signup v2 mein nahi hai.

### 4.2 Laptop management

- "Add Laptop" par one-time connect code banta hai, expiry ke saath.
- Agent pehli dafa code use karta hai, laptop register hota hai, permanent secret token milta hai.
- Token database mein **hashed** save hoga, plain kabhi nahi.
- Laptops list: naam, agent label, online/offline, akhri activity, aaj ke alerts, risk score.
- Revoke karte hi token usi waqt khatam.

### 4.3 Windows agent

- Company ke chunay hue mode ke mutabiq silent ya visible.
- Windows start par auto-start. Crash ho to khud restart.
- Record: active app, window title, duration, idle time, **clipboard events (copy/paste — sirf account/phone pattern detection ke liye, sensitive data agent par hi masked)**.
- Screenshot **sirf trigger par** (dekhein 2.1): chat app active ho to default har 60 second (setting se changeable), clipboard number par foran ek, watchlist par har interval. Trigger list server se config mein aati hai.
- **Keyboard hook / keystroke logging nahi.**
- Payment/bank app ya site khulay to burst mode: har 5 second screenshot.
- Server na mile to offline queue, connect hotay hi bhej de. Data zaya nahi hoga.
- Agent sirf outbound HTTPS rabta karega. Laptop par koi port nahi khulega.
- Agent update signed hoga. Ghalat ya purana agent version server reject kar sakta hai.
- Maloom risk: kuch antivirus naye unsigned `.exe` ko flag kar sakte hain. Setup guide mein exception ka tareeqa likha hoga. Code-signing certificate bechne se pehle lena hoga.

### 4.4 Dashboard

- **Overview:** online laptops, aaj ke red alerts, payment activities, sab se zyada risk wala laptop.
- **Laptop detail:** date-wise timeline, screenshot gallery, alerts, risk history.
- **Alerts:** filter by type/company/laptop/date, dekha/na-dekha, alert se seedha screenshots.
- **Official Accounts:** whitelist add/remove, har change audit log mein.
- **Chats:** connected Slack/Zoom ke flagged messages.
- **Audit Log:** kis admin ne kab kya dekha ya badla. Sirf Company Admin aur Super Admin ko, apni had tak.
- **Settings:** screenshot interval, payment domains, **chat app/trigger list**, retention days, **alert email addresses**, mode silent/prevention.

### 4.5 Payment Alert Engine

- Bank/payment domains aur apps ki list settings se editable.
- Payment site pehli dafa khulay to khaas warning.
- Ek hi waqia par baar baar alert nahi: dedupe window hoga.

### 4.6 Slack / Zoom integrations

- Har company apna Slack workspace aur Zoom account dashboard se OAuth se connect karegi. Password system ko nahi milta.
- Cron schedule par naye messages parhe jayenge, un par wahi account detection chalegi.
- OAuth tokens **AES-256-GCM encrypted** save honge, key sirf `.env` mein.
- Zoom chat API ki access har plan par nahi hoti. Jitni access milay, status dashboard par saaf likha hoga: connected ya limited. Jhoot daawa nahi hoga.

---

## 5. Data model — PostgreSQL

| Table | Aham fields |
|---|---|
| `companies` | id, name, slug, plan_device_limit, plan_expires_at, mode, created_at |
| `admins` | id, company_id (**Super Admin ke liye NULL**), email, password_hash, role, mfa_secret_encrypted, last_login_at |
| `sessions` | id, admin_id, refresh_token_hash, family_id, expires_at, revoked_at, ip, user_agent |
| `laptops` | id, company_id, name, agent_label, token_hash, status, watchlist, last_seen_at |
| `connect_codes` | id, company_id, code_hash, expires_at, used_at |
| `events` | id, company_id, laptop_id, type, app_name, window_title, domain, started_at, ended_at |
| `screenshots` | id, company_id, laptop_id, storage_key, captured_at, is_payment, ocr_text_masked, processing_status |
| `official_accounts` | id, company_id, label, type (`bank`, `iban`, `jazzcash`, `easypaisa`, `raast`, `zelle`, `cashapp`, `venmo`, `other`), provider_name, account_hmac, account_last4, account_encrypted, is_active, valid_until, created_by, created_at, deactivated_by, deactivated_at |
| `detections` | id, company_id, laptop_id, screenshot_id, chat_message_id, detected_last4, detected_hmac, matched, confidence |
| `alerts` | id, company_id, laptop_id, type, severity, message, seen_at, created_at |
| `alert_notifications` | id, company_id, alert_id, channel (`email`), recipient, status, sent_at, error |
| `evidence_packs` | id, company_id, laptop_id, alert_id, storage_key, created_by, created_at |
| `connected_accounts` | id, company_id, provider, tokens_encrypted, status, last_sync_at |
| `chat_messages` | id, company_id, provider, channel, sender, text_masked, sent_at, flagged |
| `checker_checks` | id, company_id, checked_hmac, checked_last4, matched, ip_hash, created_at |
| `audit_logs` | id, company_id, actor_admin_id, action, target_type, target_id, ip, created_at |
| `settings` | company_id, key, value |

**Data rules:**

- Poora card number, OTP ya CNIC kabhi database, storage, log ya backup mein nahi jayega.
- Official account ka poora number sirf encrypted form mein hoga, matching ke liye **HMAC-SHA256 (secret key sirf `.env` mein)** hoga, dashboard mein sirf aakhri 4 digits dikhein ge. Plain SHA-256 nahi — account numbers chhote hain, plain hash brute-force se ulta ho sakta hai.
- Matching se pehle number normalize hoga (spaces, dashes, `+92`/`0` prefix) taake ek hi number ke do roop alag na samjhe jayein.
- Har tenant query mein `company_id` server-side session se aayega, client ke bheje hue id par bharosa nahi hoga.
- **Super Admin rule:** Super Admin ka `company_id` NULL hai. Super Admin routes alag hon ge aur explicit role check karein ge. Company routes par NULL company_id ka matlab "sab companies" kabhi nahi hoga — request reject hogi.

---

## 6. API — saari routes protected, default-deny

### Public routes — sirf ye

- `GET /check/[companySlug]` — Customer Checker page
- `POST /api/checker/[companySlug]` — account check, rate limited, jawab sirf haan/naa
- `GET /login`

Is ke ilawa har page aur har API route band hai jab tak auth sabit na ho.

### Agent routes — laptop token lazmi

- `POST /api/agent/register` — one-time connect code se token
- `POST /api/agent/heartbeat`
- `POST /api/agent/events` — batch, size limit ke saath
- `POST /api/agent/screenshots/upload-url` — short-lived Supabase signed upload URL, sirf `quarantine` bucket, fixed content-type aur max size ke saath. Request mein trigger ki wajah lazmi
- `POST /api/agent/screenshots/complete` — upload mukammal, OCR job queue mein
- `GET /api/agent/config`

### Admin routes — login + role + company check lazmi

- Companies aur plans: sirf Super Admin
- Laptops, connect code, revoke
- Timeline, screenshots, alerts
- Official accounts
- Evidence Pack banana/download
- Integrations connect/disconnect
- Settings (alert emails samait), audit log

---

## 7. SECURITY — is PRD ka sab se aham hissa

Ye system doosri companies ke employees ka data rakhega. Security feature nahi, bunyad hai. Neeche har wo kamzori likhi hai jis se sites hack hoti hain, aur har ek ka OfficeGuard mein ilaaj lazmi hai. Ek bhi reh jaye to release nahi hogi.

### 7.1 Auth — login ki hifazat

1. **Weak hashing nahi:** passwords **Argon2id** se hash honge, har password ka alag salt. MD5, SHA-1, plain SHA-256 ya plain text kabhi nahi.
2. **Login rate limiting:** ek account aur ek IP par baar baar ghalat password ki koshish par dheere dheere delay aur phir temporary lock. Har nakam koshish audit log mein.
3. **JWT secret source code mein nahi:** secret sirf `.env` mein, kam az kam 32 random bytes. Code, Git, `.rar` ya chat mein kabhi nahi. Sirf `.env.example` jayega, khaali naam ke saath.
4. **JWT expiry lazmi:** access token short-lived hoga, masalan 15 minute. Bina expiry wala token kabhi nahi.
5. **Missing auth checks nahi:** default-deny. Middleware sirf pehli deewar hai, asal check **har API route ke andar server-side** hoga. Middleware par akela bharosa nahi.
6. **Role check har sensitive route par:** company banana aur plan badalna sirf Super Admin. Company Admin un routes tak pohanch hi nahi sakta.
7. **Tenant isolation / IDOR protection:** har request mein company session se niklegi. URL mein id badal kar doosri company ka laptop, screenshot ya alert nahi khulega. Server har dafa verify karega.
8. **Mazboot password policy** aur Super Admin ke liye **MFA lazmi** hoga.
9. Login par ghalat email aur ghalat password ka jawab ek jaisa hoga, taake koi ye na jaan sakay ke email system mein hai ya nahi.

### 7.2 Session aur refresh tokens

10. **Session id login par regenerate hoga.** Purana session id login ke baad kaam nahi karega.
11. **Refresh tokens rotate honge:** har istemal par naya refresh token, purana khatam. Agar purana token dobara use ho to poora session family revoke aur admin ko **email** alert — ye chori ki nishani hai.
12. Refresh token database mein **hashed** save hoga, plain nahi.
13. Cookies: `HttpOnly`, `Secure`, `SameSite=Lax` ya sakht jahan mumkin ho. Token JavaScript ko nahi milega.
14. Logout par server-side session revoke hoga, sirf cookie delete karna kaafi nahi.
15. State badalne wali requests par **CSRF protection** hogi.

### 7.3 API security

16. **Input validation har jagah:** har API input Zod schema se guzrega. Jo field schema mein nahi, wo reject. Type, length, format sab check hoga.
17. **SQL injection nahi:** Prisma ki parameterized queries. Raw SQL sirf majboori mein, hamesha parameters ke saath, string jod kar kabhi nahi.
18. **Request body size limit:** har route ki apni had. Events batch ki alag, saaf limit. Screenshot server se guzarta hi nahi — presigned URL par size aur content-type ki had storage level par lagegi.
19. **CORS sakht:** sirf apni domain allow hogi. `*` wildcard kabhi nahi, khaas tor par credentials ke saath to bilkul nahi.
20. **Sensitive data API response mein nahi:** `password_hash`, token, secret, poora account number, encrypted fields — ye kabhi response mein nahi jayenge. Har response ke liye alag safe shape banegi.
21. **Pagination ki had:** list APIs mein page size ki max limit hogi.
22. **File upload check:** screenshot sirf image type, size limit, file ka naam/storage key server banayega. User ke diye naam par bharosa nahi. Upload ke baad worker file ki asal type (magic bytes) check karega.
23. **Rate limiting sirf login par nahi:** checker, agent API, evidence pack, password reset aur **alert emails** par bhi.
24. Error jawab saada hoga: kya ghalat hua, bas. Andar ki tafseel nahi.

### 7.4 Database aur secrets

25. **DB credentials hardcoded nahi:** connection string sirf `.env` mein. Code, README, screenshot ya chat mein kabhi nahi.
26. **DB user ke zyada ikhtiyar nahi:** app wala DB user sirf apni tables par zaroori kaam kar sakega. Superuser nahi hoga. Migration wala user alag hoga aur sirf deploy ke waqt use hoga.
27. **Sensitive data encrypted:** OAuth tokens aur official account numbers AES-256-GCM se field-level encrypted. Encryption key aur HMAC key alag alag, sirf `.env` mein, database mein nahi.
28. Database encrypted at rest hoga, backups on honge, aur restore ka test bhi hoga.
29. Laptop token, connect code aur refresh token — teeno hashed save honge. Database leak ho jaye to bhi in se login nahi hoga.
30. Connect code one-time hoga aur ghanton mein expire ho jayega.
30a. **Gmail credentials:** sirf Google **App Password** (2-Step Verification wale alag Gmail account ka), sirf `.env` mein. Asal Gmail password kabhi nahi. Is account ka kaam sirf alerts bhejna hoga.
30b. **Supabase Storage keys:** `SUPABASE_SERVICE_ROLE_KEY` sirf server `.env` mein (client/browser ko kabhi nahi). Dono buckets (`quarantine`, `evidence`) `public: false` honge — koi public URL nahi.
30c. **Worker VPS hardening:** SSH sirf key se (password login band), firewall par koi inbound port nahi siwaye SSH (apne IP tak), automatic security updates on, secrets sirf server ki `.env` mein, worker non-root user se chalega.

### 7.5 Production hifazat

31. **Debug mode production mein band.** Source maps public nahi honge.
32. **Stack trace error message mein nahi.** User ko saada error, asal tafseel sirf server log mein, aur log mein password/token kabhi nahi.
33. **Security headers lazmi:**
    - `Strict-Transport-Security` (HSTS)
    - `Content-Security-Policy` — sakht, inline script ki ijazat nahi jahan mumkin ho
    - `X-Content-Type-Options: nosniff`
    - `X-Frame-Options` / CSP `frame-ancestors` — clickjacking rokne ke liye
    - `Referrer-Policy`
    - `Permissions-Policy`
34. **Outdated vulnerable dependencies nahi:** `npm audit` release se pehle lazmi, high/critical vulnerability ke saath release nahi hogi. Dependabot ya barabar ka weekly check on hoga.
35. **Audit logging lazmi:** login kamyab/nakam, screenshot dekha, evidence pack download, whitelist badli, laptop revoke, plan badla, alert emails badli, checker par baar baar ghalat number — sab log hoga: kis ne, kab, kis IP se. Audit log admin khud delete nahi kar sakega.
36. Screenshots private storage mein, sirf 5 minute ke signed link se khulein ge. Public link kabhi nahi.
37. Screenshot retention default 30 din, phir auto-delete. Quarantine (unmasked) images processing ke foran baad delete.
38. Saara rabta sirf HTTPS. Agent server ki pehchan verify karke hi data bhejega.
39. Admin aur agent ke liye alag rate limits aur alag tokens. Ek ka token doosre ka kaam nahi karega.
40. **Alert email mein sensitive data nahi:** na screenshot attachment, na poora account number, na token. Sirf link jo login maangta hai.

### 7.6 Security acceptance tests — release se pehle lazmi

Ye test pass honay ke baghair deploy nahi hoga:

- [ ] Ghalat password 10 dafa lagatar — rate limit/lock lagta hai ya nahi
- [ ] Bina login har admin API route — 401 aata hai ya nahi
- [ ] Company A ka admin Company B ke laptop/screenshot/alert ki id laga kar — data milta hai ya reject hota hai
- [ ] Expired access token aur purana refresh token dobara use — reject aur session family revoke hoti hai ya nahi
- [ ] SQL injection wale alfaaz har input mein — koi asar nahi hona chahiye
- [ ] Had se bara request body / upload — reject hota hai ya nahi
- [ ] Doosri website se API call (CORS) — block hoti hai ya nahi
- [ ] API responses mein password hash, token ya poora account number to nahi ja raha
- [ ] Production error mein stack trace to nahi aa raha
- [ ] Security headers scanner se check
- [ ] `npm audit` — high/critical zero
- [ ] Screenshot ka link logout ke baad aur 5 minute ke baad — nahi khulna chahiye
- [ ] Audit log mein login, screenshot view, evidence download aur whitelist change nazar aata hai ya nahi
- [ ] Card number wali test screenshot — database, storage, quarantine (processing ke baad), PDF aur email mein poora number kahin nahi hona chahiye
- [ ] Alert email mein screenshot attachment ya poora account number nahi
- [ ] Supabase storage buckets (`quarantine`, `evidence`) public URL se nahi khulte; sirf signed URL se khulte hain
- [ ] Trigger ke baghair (Notepad active, watchlist off) koi screenshot upload nahi hota
- [ ] Whitelist mein number add karne par re-auth maangta hai, saaray admins ko email jati hai, aur audit log mein entry aati hai
- [ ] Worker VPS par port scan — SSH ke ilawa koi port khula nahi
- [ ] Super Admin (company_id NULL) ka token company route par — "sab companies" ka data nahi milna chahiye

---

## 8. Phases — kaam ki tartib

**Phase 1 — Naya project, start se.** Ye project is PRD se bilkul start se naya banega. Purana OfficeGuard code ya purana deploy plan istemal nahi hoga. Pehle foundation: latest Next.js setup, auth, security base, database schema, dashboard layout, laptop register/token, agent ka pehla version, **Gmail SMTP email alert**. Phir 2 shak walay laptops par asal test — alert sahi aata hai ya jhoota, ye asal data se pata chalega.

**Phase 2 — Signature mazboot karo.** Unknown Account Alert ki accuracy, false-positive learning, email alert ki grouping/dedupe, evidence pack, card/OTP/CNIC masking, audit log mukammal.

**Phase 3 — Different bano.** Customer Checker public page, Prevention Mode, Customer Leak pattern alert, risk score aur 3-line daily report (email).

**Phase 4 — Bechne ke liye tayyar.** Code-signing certificate, **transactional email service (apna domain, SPF/DKIM/DMARC) — Gmail se switch lazmi**, setup asaan banana, landing page, pricing, terms, pehli 5 pilot companies.

Har phase ke aakhir mein security acceptance tests dobara chalein ge.

---

## 9. Pricing soch

- Per-device monthly plan. Masalan 10, 25, 40 devices wale plan.
- Bechne ki line: **ek bachi hui payment hi poore saal ka kharcha nikaal deti hai.**
- Pehla market: Pakistan ki chhoti sales, dispatch aur call-center offices. Phir UAE/Gulf. Phir America ki dispatch aur real-estate offices, Zelle/CashApp ke saath.
- Jahan employee monitoring ke qanoon sakht hon, wahan visible/prevention mode becha jayega aur policy customer ki zimmedari Terms mein saaf likhi hogi.

---

## 10. Faislay

### Tay shuda

1. **(2026-12-20, Muhammad)** Project is PRD se start se naya banega, latest stable versions par. Purana OfficeGuard code aur purana deploy plan istemal nahi hoga.
2. **(2026-12-20, Muhammad)** **Alert channel: Email (Gmail SMTP, free).** WhatsApp future version mein — PRD update aur approval ke baad.
3. **(2026-12-21, Muhammad)** **Storage: Supabase Storage** (Cloudflare paid hone ki wajah se R2 ki jagah).
4. **(2026-12-20)** **Worker: chhota VPS + Docker, queue Postgres mein (pg-boss), OCR Tesseract.** Wajah: sab se kam fixed kharcha (~$4–6/mahina), alag queue service nahi. Agar OCR load barh jaye to worker VPS bara kiya jayega ya doosra worker lagaya jayega.
5. **(2026-12-20)** **Screenshot sirf trigger par** (chat app, payment, clipboard number, watchlist). Har liya gaya screenshot OCR + masking se guzrega.
6. **(2026-12-20)** **Gmail sirf Phase 1–3.** Pehli paying company se pehle transactional email lazmi.

7. **(2026-12-20, Muhammad)** **Screenshot retention: 30 din.**
8. **(2026-12-20)** **Apne office ka default mode: Silent.** Wajah: Prevention Mode Phase 3 mein banega; Phase 1–2 mein asal data se false-positive rate napna hai, aur agent ko pata na chale to asal leak pakda jata hai. Phase 3 ke baad 2 hafte ke Silent data dekh kar faisla hoga ke Prevention par jana hai ya nahi. Nayi companies ke liye bhi default Silent, setting se badal sakti hain.
9. **(2026-12-20)** **Customer Checker ka public naam: "OfficeGuard Verify"** — page par: *"Payment se pehle account tasdeeq karein"*. URL pattern: `<main-domain>/check/<company-slug>`. Phase 1–2 mein Vercel ka default domain; **asal domain Phase 3 (Checker launch) se pehle khareeda jayega** — naam Muhammad availability dekh kar tay karega (`officeguard.app` pehli pasand). Alag domain nahi, main domain hi — customer ka bharosa ek hi domain par bane.

### Abhi khulay — Muhammad ke faislay

- Koi nahi (domain ka naam Phase 3 se pehle, availability ke mutabiq).

### Future (is PRD mein nahi banega)

- WhatsApp alerts
- Telegram alerts
- Cloud OCR (Google Vision waghaira) — sirf agar Tesseract ki accuracy asal test mein kam nikle, PRD update ke baad

---

## 11. Feature freeze

Is PRD mein jo likha hai, sirf wahi banega. Naya feature chahiye to pehle PRD update hoga, Muhammad approve karega, phir code banega.
