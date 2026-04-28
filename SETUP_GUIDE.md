# 🛠️ دليل تشغيل مشروع هُدى — Setup Guide

> هذا الدليل لأي شخص جديد بالفريق يبي يشغّل المشروع على جهازه.

---

## 📋 المتطلبات الأساسية (ثبّتها أولاً)

| البرنامج | الإصدار المطلوب | رابط التحميل |
|----------|----------------|-------------|
| **Node.js** | v18+ (يُفضل v22) | https://nodejs.org/ |
| **Python** | 3.10+ | https://www.python.org/downloads/ |
| **PostgreSQL** | 17 | https://www.postgresql.org/download/ |
| **Git** | أي إصدار | https://git-scm.com/ |
| **Expo Go** (جوال) | آخر إصدار | App Store / Google Play |

### ⚠️ ملاحظات مهمة عند التثبيت

**Node.js:**
- حمّل النسخة **LTS** (وليس Current)
- عند التثبيت على Windows: تأكد من تفعيل **"Add to PATH"**
- بعد التثبيت، افتح PowerShell جديد وتأكد:
```bash
node -v    # لازم يطلع v18 أو أعلى
npm -v     # لازم يطلع 9 أو أعلى
```

**Python:**
- عند التثبيت: فعّل **"Add Python to PATH"** ✅
- تأكد:
```bash
python --version    # لازم 3.10+
pip --version
```

**PostgreSQL:**
- احفظ الباسورد اللي تحطه أثناء التثبيت (تحتاجه لاحقاً)
- تأكد إن الخدمة شغالة:
```bash
psql -U postgres -c "SELECT version();"
```

---

## 🚀 خطوات التشغيل

### الخطوة 1: كلون المشروع
```bash
git clone https://github.com/Huda-app2/Huda-Project.git
cd Huda-Project
```

### الخطوة 2: إنشاء قاعدة البيانات
```bash
psql -U postgres -f backup_huda.sql
```
> هذا الأمر ينشئ قاعدة `huda` كاملة مع كل الجداول والبيانات.
> لو طلب باسورد → أدخل باسورد postgres اللي حطيته أثناء تثبيت PostgreSQL.

### الخطوة 3: تشغيل الباكند
```bash
cd backend
pip install -r requirements.txt
copy .env.example .env
```
**عدّل ملف `.env`:**
```
DB_PASSWORD=الباسورد_حقك
```
ثم شغّل السيرفر:
```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```
تأكد إنه شغال: افتح http://localhost:8000/health

### الخطوة 4: تثبيت مكتبات الفرونت اند
```bash
cd native
```

**الطريقة 1 (الأفضل):**
```bash
npm install
```

**لو ما اشتغلت، جرّب بالترتيب:**

```bash
# مسح الكاش وإعادة التثبيت
npm cache clean --force
rm -rf node_modules
rm package-lock.json
npm install
```

**لو طلع خطأ صلاحيات (EPERM / EACCES):**
```bash
# شغّل PowerShell كـ Administrator
# ثم:
npm install
```

**لو طلع خطأ `npx expo` مش موجود:**
```bash
npm install -g expo-cli
npx expo install
```

### الخطوة 5: تشغيل التطبيق
```bash
npx expo start
```
- **جوال:** افتح تطبيق **Expo Go** وامسح QR Code
- **محاكي Android:** اضغط `a`
- **محاكي iOS:** اضغط `i` (Mac فقط)

---

## 🔧 حل المشاكل الشائعة

### ❌ `npm install` يعطي خطأ
```bash
# 1. تأكد من إصدار Node
node -v    # لازم v18+

# 2. مسح كل شي وإعادة التثبيت
rm -rf node_modules
rm package-lock.json
npm cache clean --force
npm install

# 3. لو Windows وصلاحيات:
#    افتح PowerShell كـ Administrator وأعد المحاولة
```

### ❌ `npx expo start` يعطي خطأ
```bash
# تأكد إنك داخل مجلد native
cd native

# مسح كاش Expo
npx expo start --clear
```

### ❌ `psql` مش موجود
```
أضف مسار PostgreSQL للـ PATH:
C:\Program Files\PostgreSQL\17\bin

أو استخدم المسار الكامل:
"C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -f backup_huda.sql
```

### ❌ الباكند ما يتصل بالقاعدة
```
تأكد من:
1. PostgreSQL شغال (الخدمة)
2. الباسورد صحيح في ملف backend/.env
3. القاعدة huda موجودة: psql -U postgres -c "\l"
```

### ❌ التطبيق ما يتصل بالباكند
```
عدّل IP الباكند في:
native/src/services/api.ts

غيّر localhost إلى IP جهازك على الشبكة:
مثال: http://192.168.1.100:8000
```

---

## 📁 هيكل المشروع
```
Huda-Project/
├── backup_huda.sql     ← ملف إنشاء القاعدة كاملة
├── TEAM_TASKS.md       ← تقسيم المهام على الفريق
├── SETUP_GUIDE.md      ← هذا الملف
├── backend/            ← الباكند (FastAPI + Python)
│   ├── .env.example    ← نسخة الإعدادات (انسخه لـ .env)
│   ├── main.py         ← نقطة الدخول
│   └── requirements.txt
└── native/             ← التطبيق (React Native + Expo)
    ├── package.json    ← المكتبات
    └── src/            ← الكود
```

---

## ✅ قائمة التحقق السريعة

- [ ] Node.js v18+ مثبت
- [ ] Python 3.10+ مثبت
- [ ] PostgreSQL 17 مثبت وشغال
- [ ] `git clone` تم
- [ ] `psql -U postgres -f backup_huda.sql` نجح
- [ ] `pip install -r requirements.txt` نجح
- [ ] `.env` تم إنشاؤه وتعديل الباسورد
- [ ] `uvicorn main:app --reload` شغال
- [ ] `npm install` في native/ نجح
- [ ] `npx expo start` شغال
- [ ] Expo Go على الجوال يعرض التطبيق
