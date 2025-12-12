# 🧪 Testing Guide - Next Steps After SQL Setup

## ✅ What You've Completed
1. ✅ Dependencies installed (`npm install`)
2. ✅ Database schema applied (SQL editor in Supabase)
3. ✅ Build configuration fixed

## 📋 Next Steps to Reach Testing Stage

### Step 1: Create Environment Variables File

Create a file named `.env.local` in the root directory:

```env
# Required - Get from Supabase Dashboard → Settings → API
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key-here
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here

# Optional
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_ENABLE_DEMO_MODE=false
```

**How to get these values:**
1. Go to your Supabase project dashboard
2. Click **Settings** → **API**
3. Copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role** key → `SUPABASE_SERVICE_ROLE_KEY` (⚠️ Keep secret!)

### Step 2: Create Storage Buckets

In Supabase Dashboard → **Storage**:

1. **Create bucket: `models`**
   - Public: Yes (or configure RLS)
   - Purpose: Store uploaded CAD/PDF files

2. **Create bucket: `snapshots`**
   - Public: Yes
   - Purpose: Store 3D model snapshots

3. **Create bucket: `exports`**
   - Public: Yes
   - Purpose: Store exported PDF reports

### Step 3: Fix Remaining Build Issues

Run the build to check for any remaining issues:
```bash
npm run build
```

If there are errors, they'll be shown. Most common issues:
- Missing environment variables
- TypeScript type errors (we'll fix these)

### Step 4: Start Development Server

Once build passes:
```bash
npm run dev
```

Open: http://localhost:3000

### Step 5: Run Tests

```bash
npm test
```

## 🧪 Manual Testing Checklist

### Authentication
- [ ] Go to `/login`
- [ ] Create account (auto-signup enabled)
- [ ] Verify login works

### File Upload
- [ ] Go to `/upload`
- [ ] Upload a `.glb` file
- [ ] Upload a `.pdf` file
- [ ] Check validation (try invalid file)

### 3D Viewer
- [ ] Open a 3D model
- [ ] Test annotation tools
- [ ] Test snapshot feature

### PDF Viewer
- [ ] Open a PDF
- [ ] Test annotation tools
- [ ] Save overlay

## 🐛 Troubleshooting

**Build fails:**
- Check `.env.local` exists and has all variables
- Run `npm install` again
- Check TypeScript errors in build output

**"Permission denied" errors:**
- Verify RLS policies are active
- Check storage bucket policies
- Ensure you're logged in

**"Module not found":**
```bash
npm install
```

## 🚀 Quick Start Commands

```bash
# 1. Create .env.local (do manually)
# 2. Create storage buckets in Supabase (do manually)
# 3. Build the project
npm run build

# 4. If build succeeds, start dev server
npm run dev

# 5. Run tests
npm test
```

## 📝 Current Status

- ✅ Dependencies: Installed
- ✅ Database: Schema applied
- ⏳ Environment: Need to create `.env.local`
- ⏳ Storage: Need to create buckets
- ⏳ Build: Fixing remaining issues
- ⏳ Testing: Ready after build passes

**You're almost there!** Just need to:
1. Create `.env.local` with your Supabase credentials
2. Create the 3 storage buckets
3. Fix any remaining build errors
4. Start testing! 🎉

