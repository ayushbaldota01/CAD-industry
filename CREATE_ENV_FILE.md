# 🔐 Create .env.local File

## IMPORTANT: Create this file manually

Since `.env.local` contains sensitive credentials, you need to create it manually.

## Steps:

1. **Create a new file** named `.env.local` in the root directory:
   ```
   C:\Users\91982\Desktop\CAD-industry-master\.env.local
   ```

2. **Copy and paste this content** (replace `your-service-role-key-here` with your actual key):

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://sepbtxjylabkktmwmgwg.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNlcGJ0eGp5bGFia2t0bXdtZ3dnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU0NjU2NjUsImV4cCI6MjA4MTA0MTY2NX0.Ffuh-4kNKenAesDWtojM7tl14TuMcmoJGsxXyvXs3xY

# Service Role Key (Required for API routes)
# ⚠️ Get this from: Supabase Dashboard → Settings → API → service_role key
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

3. **Get your Service Role Key:**
   - Go to: https://supabase.com/dashboard/project/sepbtxjylabkktmwmgwg
   - Click: **Settings** → **API**
   - Find: **service_role** key (the secret one)
   - Replace `your-service-role-key-here` with the actual key

4. **Save the file**

## After creating .env.local:

Run these commands:
```bash
npm run dev
```

Then open: http://localhost:3000


