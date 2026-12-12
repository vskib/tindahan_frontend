# Che’s Tindahan frontend

## Local setup

1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env.local` and fill in the Supabase project URL, the Supabase **anon/public** key, and the API URL.
3. Start the backend from `../tindahan_backend` so it is available at the API URL. The default local API URL is `http://localhost:3000`.
4. Run `npm ci`, then `npm run dev` in this folder.

The Supabase service role key belongs only in the backend environment. Never put it in a `VITE_*` variable; Vite includes those values in the browser build.

## Product images

Apply `../supabase/migrations/002_add_product_images.sql` to the Supabase project before using product images. It adds the `image_path` column, creates the public `product-images` bucket (5 MB maximum; JPG, PNG, and WebP), and restricts uploads and deletes to active owners. Photos are shrunk to 800 pixels in the browser before they are uploaded.

## Public demo

**Try the demo** on the landing page opens `/?demo=owner` or `/?demo=cashier`. It shows a made-up store from `src/demo/data.js`, never contacts the API or Supabase, and refuses every change. When an API response changes shape, change the demo data too.

## Reports and backup

The sales report is described once in `src/lib/salesReport.js` and used for the screen, the printout, the PDF and the Excel file. **My account → Download backup** (owner only) saves every record in one Excel file. It is a copy for safekeeping; there is no restore button.

## Store roles

The owner manages products, stock, staff accounts, and store-wide reporting. Cashiers can sell, browse active products, review their own sales, and manage customer Utang balances and payments. Apply all backend migrations before enabling GCash/Maya, custom-price checkout, or Utang, then create cashier accounts from **My account → Manage cashiers**.

**Forgot password** needs three settings in Supabase under Authentication: the website address as Site URL (URL Configuration), a custom SMTP sender, and the "Reset password" email template from `supabase/email/reset-password.html`. Selling without internet uses the service worker that `npm run build` writes to `dist/sw.js`; it is not active in `npm run dev`.

The POS records favorites and fast-moving item counts in the current cashier's browser storage. Favorites are starred manually; fast-moving items rank products sold on that device.

## Sign-in and user agreement

Selecting **Remember me** keeps the sign-in session in browser storage across restarts. Without it, the session is limited to the current browser tab. Sign-in requires accepting the User Agreement draft shown in the app; the store operator should review and customize the draft before treating it as final terms.

## Printing and scanning

Use a secure HTTPS address for camera scanning outside localhost. Printing uses the browser’s print dialog, so select the connected receipt printer there.