# Che’s Tindahan frontend

## Local setup

1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env.local` and fill in the Supabase project URL, the Supabase **anon/public** key, and the API URL.
3. Start the backend from `../tindahan_backend` so it is available at the API URL. The default local API URL is `http://localhost:3000`.
4. Run `npm ci`, then `npm run dev` in this folder.

The Supabase service role key belongs only in the backend environment. Never put it in a `VITE_*` variable; Vite includes those values in the browser build.

## Product images

Apply `../supabase/migrations/002_add_product_images.sql` to the Supabase project before using product images. It adds the `image_path` column, creates the public `product-images` bucket (5 MB maximum; JPG, PNG, and WebP), and restricts uploads and deletes to active owners.

## Store roles

The owner manages products, stock, staff accounts, and store-wide reporting. Cashiers can sell, browse active products, and review summaries and history for their own sales. Create cashier accounts from **Account → Staff accounts** after the owner account is configured.

## Sign-in and user agreement

Selecting **Remember me** keeps the sign-in session in browser storage across restarts. Without it, the session is limited to the current browser tab. Sign-in requires accepting the User Agreement draft shown in the app; the store operator should review and customize the draft before treating it as final terms.

## Printing and scanning

Use a secure HTTPS address for camera scanning outside localhost. Printing uses the browser’s print dialog, so select the connected receipt printer there.