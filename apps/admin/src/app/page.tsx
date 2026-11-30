import { redirect } from 'next/navigation';

/**
 * Admin home — skeleton only (Stage 1 Step 1).
 * There is no dashboard yet; every admin route lives behind /login,
 * which is wired to Supabase in Step 3.
 */
export default function AdminHomePage() {
  redirect('/login');
}
