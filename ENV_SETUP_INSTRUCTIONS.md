# 🔐 Environment Setup Instructions

## ✅ Your Supabase Credentials

I've prepared your environment configuration. You need to create the `.env.local` file manually since it contains sensitive information.

## 📝 Create `.env.local` File

**Create a file named `.env.local` in the root directory** (`C:\Users\91982\Desktop\CAD-industry-master\.env.local`) with the following content:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://sepbtxjylabkktmwmgwg.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNlcGJ0eGp5bGFia2t0bXdtZ3dnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU0NjU2NjUsImV4cCI6MjA4MTA0MTY2NX0.Ffuh-4kNKenAesDWtojM7tl14TuMcmoJGsxXyvXs3xY

# Service Role Key (Required for API routes)
# ⚠️ Get this from: Supabase Dashboard → Settings → API → service_role key
# ⚠️ IMPORTANT: Keep this secret! Never commit to git!
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here

# Application Configuration
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_ENABLE_DEMO_MODE=false

# File Upload Limits (in bytes - 100MB default)
NEXT_PUBLIC_MAX_FILE_SIZE=104857600
NEXT_PUBLIC_MAX_FILES_PER_UPLOAD=1

# Rate Limiting
RATE_LIMIT_REQUESTS_PER_MINUTE=60
```

## 🔑 How to Get Service Role Key

1. Go to your Supabase Dashboard: https://supabase.com/dashboard
2. Select your project: `sepbtxjylabkktmwmgwg`
3. Click **Settings** → **API**
4. Find the **service_role** key (it's the secret one, not the anon key)
5. Copy it and replace `your-service-role-key-here` in the `.env.local` file

## ✅ After Creating `.env.local`

1. **Test the build:**
   ```bash
   npm run build
   ```

2. **Start the development server:**
   ```bash
   npm run dev
   ```

3. **Open in browser:**
   ```
   http://localhost:3000
   ```

## 🎯 Next Steps

1. ✅ Create `.env.local` file (you need to do this manually)
2. ✅ Add your service_role key
3. ✅ Create storage buckets in Supabase (see below)
4. ✅ Test the application

## 📦 Storage Buckets Setup

In Supabase Dashboard → **Storage**, create these buckets:

1. **Bucket: `models`**
   - Public: Yes
   - Purpose: Store uploaded CAD/PDF files

2. **Bucket: `snapshots`**
   - Public: Yes
   - Purpose: Store 3D model snapshots

3. **Bucket: `exports`**
   - Public: Yes
   - Purpose: Store exported PDF reports

## 🚀 Quick Start

Once `.env.local` is created with the service_role key:

```bash
# Build the project
npm run build

# If build succeeds, start dev server
npm run dev

# Open http://localhost:3000
```

## ⚠️ Security Note

The `.env.local` file is already in `.gitignore`, so it won't be committed to git. This is important for security!

