# Supabase সেটআপ নির্দেশিকা

আগে পুরোনো অ্যাপে **Settings → Download JSON backup** করুন।

## ১. Project তৈরি
1. https://supabase.com এ account খুলুন (এই email টিই পরে অ্যাপে ব্যবহার করুন, কারণ ৭ নম্বর দেখুন)।
2. **New project** চাপুন, Free plan বেছে নিন, নাম দিন `studyvault`।
3. Database password দিন ও নিরাপদে রাখুন। **এটি অ্যাপে বা কাউকে দেবেন না।** Region: আপনার কাছাকাছি (যেমন Singapore বা Mumbai)।

## ২. Table তৈরি
1. বাম মেনুতে **SQL Editor → New query**।
2. `supabase/migrations/001_studyvault.sql` ফাইলের সব লেখা paste করে **Run** চাপুন।
3. **Table Editor**-এ ৭টি table দেখুন, প্রতিটিতে RLS চালু থাকবে।

## ৩. URL ও key নিন
Project-এর **Connect** বাটন বা **Project Settings → API Keys** থেকে:
- Project URL (`https://xxxx.supabase.co`)
- **Publishable key** (`sb_publishable_...`)

`sb_secret_...` বা `service_role` key **কখনো** নেবেন না।

## ৪. অ্যাপে বসান
`.env.example` কপি করে নাম দিন `.env.local`, তারপর:

    VITE_SUPABASE_URL=https://xxxx.supabase.co
    VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxx

তারপর server বন্ধ করে আবার `npm run dev` দিন।

## ৫. ঠিকানা অনুমোদন
**Authentication → URL Configuration**:
- Site URL: `http://localhost:5173`
- Redirect URLs: `http://localhost:5173/**`

## ৬. Email যাচাই চালু রাখুন
**Authentication → Sign In / Providers → Email**-এ Email চালু এবং **Confirm email** চালু রাখুন।

## ৭. Email-এর সীমা
Supabase-এর নিজস্ব email সেবা শুধু আপনার project team-এর ঠিকানায় পাঠায়, তাও ঘণ্টায় খুব কম সংখ্যক। নিজের জন্য পরীক্ষা করতে Supabase account-এর email ব্যবহার করুন। অন্য ঠিকানার জন্য **Authentication → Emails → SMTP Settings**-এ custom SMTP লাগবে।

Verification ও reset link **যে ব্রাউজার থেকে অনুরোধ করেছেন, সেখানেই** খুলুন।

## ৮. প্রথম sync
Settings → Cloud Sync → Register → email যাচাই → Log in → **Check differences** → backup ডাউনলোড → **Confirm and sync**।

## ৯. আসল সংযোগ পরীক্ষার তালিকা
- [ ] Register করলে email আসে, link খুললে account যাচাই হয়
- [ ] Login, Logout, আবার Login
- [ ] Forgot password → নতুন password দিয়ে Login
- [ ] Sync-এর পর Table Editor-এ আপনার ডেটা দেখা যায়
- [ ] অন্য একটি ব্রাউজারে (যেমন Edge) Login → Check differences → Confirm: একই ডেটা আসে
- [ ] Internet বন্ধ করে task যোগ করুন, চালু করে ৩০ সেকেন্ড অপেক্ষা: Synced
- [ ] দুই ব্রাউজারে একই task আলাদাভাবে বদলান: Conflict দেখায়
- [ ] দ্বিতীয় account (team-এ যোগ করা email) প্রথমজনের ডেটা পায় না

ফোনে ব্যবহার করতে অ্যাপটি online-এ deploy করতে হবে (Phase 14)। ফোন থেকে `localhost` খোলা যায় না।

Free project অনেক দিন ব্যবহার না হলে pause হতে পারে; Dashboard থেকে আবার চালু করা যায়।
