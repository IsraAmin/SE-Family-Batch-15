# أسرة برمجيات الدفعة 15 — SUST

منصة إدارة الأسرة والأمانات الأربع، React + TypeScript + Vite + Supabase.

## Deployment

Public repository; frontend deployment target: GitHub Pages. The independent Supabase project is `SE-Family-Batch-15`. Administrative data is protected by database RLS; never commit service-role keys, VAPID private keys, `.env.local` or beneficiary information.

The initial source archive is prepared separately. Upload `se-family15-pages.zip` at the repository root, then select **Settings → Pages → Source → GitHub Actions**. The deployment workflow will build the extracted application. The repository is not yet a deployed application until the build and Pages deployment succeed.
