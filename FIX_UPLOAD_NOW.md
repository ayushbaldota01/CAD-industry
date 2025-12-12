# 🚨 UPLOAD FIX - DO THIS NOW

## ❌ Root Cause Found
Your `.env.local` file is **MISSING**! This is why uploads fail.

## ✅ IMMEDIATE FIX (2 Minutes)

### Step 1: Create `.env.local` File

1. **Create a new file** in project root: `C:\Users\91982\Desktop\CAD-industry-master\.env.local`

2. **Copy and paste this** (replace the service_role key):

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://sepbtxjylabkktmwmgwg.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNlcGJ0eGp5bGFia2t0bXdtZ3dnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU0NjU2NjUsImV4cCI6MjA4MTA0MTY2NX0.Ffuh-4kNKenAesDWtojM7tl14TuMcmoJGsxXyvXs3xY

# ⚠️ CRITICAL: Get this from Supabase Dashboard
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here

# Application Configuration
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_ENABLE_DEMO_MODE=false

# File Upload Limits
NEXT_PUBLIC_MAX_FILE_SIZE=104857600
NEXT_PUBLIC_MAX_FILES_PER_UPLOAD=1
RATE_LIMIT_REQUESTS_PER_MINUTE=60
```

3. **Get Service Role Key:**
   - Go to: https://supabase.com/dashboard/project/sepbtxjylabkktmwmgwg/settings/api
   - Find **"service_role"** key (the secret one, NOT anon key)
   - Copy it
   - Replace `your-service-role-key-here` in `.env.local`

### Step 2: Create Storage Buckets

1. Go to: https://supabase.com/dashboard/project/sepbtxjylabkktmwmgwg/storage/buckets

2. **Create 3 buckets:**

   **Bucket 1: `models`**
   - Click **"New bucket"**
   - Name: `models`
   - **Public**: Toggle **ON** ✅
   - File size limit: `104857600` (100 MB)
   - Click **Create**

   **Bucket 2: `snapshots`**
   - Click **"New bucket"**
   - Name: `snapshots`
   - **Public**: Toggle **ON** ✅
   - Click **Create**

   **Bucket 3: `exports`**
   - Click **"New bucket"**
   - Name: `exports`
   - **Public**: Toggle **ON** ✅
   - Click **Create**

### Step 3: Restart Dev Server

1. **Stop the server** (Ctrl+C in terminal)
2. **Restart:**
   ```bash
   npm run dev
   ```

### Step 4: Test Upload

1. Go to: http://localhost:3000/upload
2. Select a file (e.g., `.glb` or `.pdf`)
3. Click **"Launch Viewer"**
4. **Should work now!** ✅

---

## ✅ Verification

Run this to check your setup:
```bash
node check-upload-setup.js
```

You should see all ✅ green checkmarks.

---

## 🐛 If Still Not Working

Check the browser console error message:

- **"Service role key missing"** → Add `SUPABASE_SERVICE_ROLE_KEY` to `.env.local` and restart
- **"Bucket not found"** → Create the `models` bucket in Dashboard
- **"RLS policy error"** → Make sure bucket is **PUBLIC** in Settings

---

## 📝 What I Fixed in Code

1. ✅ Added service role key validation
2. ✅ Added bucket auto-creation (if admin has permissions)
3. ✅ Better error messages
4. ✅ Improved logging for debugging

**The code is ready - you just need to add the `.env.local` file!** 🚀


